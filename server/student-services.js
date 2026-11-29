import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { pool, transaction } from "./db.js";
import { digest, fail } from "./security.js";
import { performance } from "./operations/records.js";

export const studentServices = Router();
export const publicStudentIdentity = Router();
const rows = async (db, sql, args = []) => (await db.execute(sql, args))[0];
const positive = (value, label = "record") => {
  if (!/^[1-9]\d{0,9}$/.test(String(value)) || Number(value) > 2147483647)
    fail(422, "INVALID_INPUT", `Choose a valid ${label}.`);
  return Number(value);
};
const requireRole = (req, ...roles) => {
  if (!roles.includes(req.user.role))
    fail(403, "FORBIDDEN", "This service is unavailable for your role.");
};
const audit = (db, actor, action, resource, id) =>
  db.execute(
    "INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,?,?,?)",
    [actor, action, resource, id],
  );
const identityFields = ["name", "student_no", "program", "status"];
const policyFields = (policy) => {
  const value =
    typeof policy.identity_fields === "string"
      ? JSON.parse(policy.identity_fields)
      : policy.identity_fields;
  return Array.isArray(value)
    ? value.filter((field) => identityFields.includes(field))
    : [];
};
const identityQuery =
  "SELECT s.user_id,s.student_no,s.status,u.active,u.name,p.name program FROM students s JOIN users u ON u.id=s.user_id JOIN programs p ON p.id=s.program_id WHERE s.user_id=?";
const policy = async (db) =>
  (await rows(db, "SELECT * FROM student_service_policy WHERE id=1"))[0];

studentServices.get("/routine-options", async (req, res) => {
  requireRole(req, "ADMIN");
  const semester = req.query.semester
    ? positive(req.query.semester, "semester")
    : null;
  const offerings = await rows(
    pool,
    `SELECT o.id,o.term,o.teacher,o.program,o.batch,o.section,o.capacity,o.kind,c.code,c.name course_name,t.name semester,u.name teacher_name,tt.room,tt.slot,tt.published FROM offerings o JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term JOIN users u ON u.id=o.teacher LEFT JOIN timetable tt ON tt.offering=o.id${semester ? " WHERE o.term=?" : ""} ORDER BY t.starts_on DESC,c.code,o.section`,
    semester ? [semester] : [],
  );
  const rooms = await rows(
    pool,
    "SELECT r.id,r.name,r.capacity,r.kind,COALESCE(d.active,1) active,d.building FROM rooms r LEFT JOIN room_details d ON d.room=r.id ORDER BY r.name",
  );
  const slots = await rows(
    pool,
    "SELECT id,weekday,start_time,end_time FROM time_slots ORDER BY id",
  );
  res.json({
    data: {
      offerings,
      rooms,
      slots,
      timezone: "Asia/Dhaka",
      limitation:
        "One weekly meeting per offering is supported by the existing timetable model.",
    },
  });
});
studentServices.put("/routine", async (req, res) => {
  requireRole(req, "ADMIN");
  const b = req.body ?? {},
    offering = positive(b.offering, "course offering"),
    room = positive(b.room, "room"),
    slot = positive(b.slot, "time slot");
  if (typeof b.published !== "boolean")
    fail(422, "INVALID_INPUT", "Choose whether the schedule is published.");
  await transaction(async (db) => {
    const [lock] = await rows(
      db,
      "SELECT id FROM workflow_lock WHERE id=1 FOR UPDATE",
    );
    if (!lock)
      fail(
        503,
        "CONFIGURATION_REQUIRED",
        "Scheduling is unavailable until database setup is complete.",
      );
    const [o] = await rows(
      db,
      "SELECT o.*,s.starts_on,s.ends_on,c.active course_active,u.active teacher_active,COALESCE(sd.status,'Active') section_status FROM offerings o JOIN semesters s ON s.id=o.term JOIN courses c ON c.id=o.course JOIN users u ON u.id=o.teacher LEFT JOIN section_details sd ON sd.offering=o.id WHERE o.id=?",
      [offering],
    );
    const [r] = await rows(
      db,
      "SELECT r.*,COALESCE(d.active,1) active FROM rooms r LEFT JOIN room_details d ON d.room=r.id WHERE r.id=?",
      [room],
    );
    const [time] = await rows(db, "SELECT * FROM time_slots WHERE id=?", [
      slot,
    ]);
    if (!o || !r || !time)
      fail(404, "NOT_FOUND", "The offering, room or time slot is unavailable.");
    if (!o.course_active || !o.teacher_active || o.section_status === "Closed")
      fail(422, "INVALID_INPUT", "Use an active course, teacher and section.");
    if (
      !r.active ||
      r.kind !== o.kind ||
      Number(r.capacity) < Number(o.capacity)
    )
      fail(
        422,
        "INVALID_ROOM",
        "Choose an active room of the required type with enough seats for the section capacity.",
      );
    if (time.start_time >= time.end_time)
      fail(422, "INVALID_TIME_SLOT", "The time slot must end after it starts.");
    const overlapArgs = [time.weekday, time.end_time, time.start_time];
    if (
      (
        await rows(
          db,
          "SELECT 1 FROM unavailable u JOIN time_slots t ON t.id=u.slot WHERE u.teacher=? AND t.weekday=? AND t.start_time<? AND t.end_time>? LIMIT 1",
          [o.teacher, ...overlapArgs],
        )
      ).length
    )
      fail(
        409,
        "TEACHER_UNAVAILABLE",
        "The assigned teacher is unavailable during this time.",
      );
    if (
      (
        await rows(
          db,
          "SELECT 1 FROM room_blocks b JOIN time_slots t ON t.id=b.slot WHERE b.room=? AND t.weekday=? AND t.start_time<? AND t.end_time>? LIMIT 1",
          [room, ...overlapArgs],
        )
      ).length
    )
      fail(409, "ROOM_UNAVAILABLE", "The room is blocked during this time.");
    const conflicts = await rows(
      db,
      "SELECT tt.room,o.teacher,o.program,o.batch,c.code,EXISTS(SELECT 1 FROM registrations a JOIN registrations b ON b.student=a.student WHERE a.offering=? AND b.offering=o.id AND a.status IN ('Pending','Approved') AND b.status IN ('Pending','Approved')) shared_student FROM timetable tt JOIN offerings o ON o.id=tt.offering JOIN semesters s ON s.id=o.term JOIN courses c ON c.id=o.course JOIN time_slots t ON t.id=tt.slot WHERE tt.offering<>? AND s.starts_on<=? AND s.ends_on>=? AND t.weekday=? AND t.start_time<? AND t.end_time>?",
      [offering, offering, o.ends_on, o.starts_on, ...overlapArgs],
    );
    for (const conflict of conflicts) {
      if (conflict.room === room)
        fail(
          409,
          "ROOM_CONFLICT",
          "This room is already scheduled for " +
            conflict.code +
            " during overlapping semester dates.",
        );
      if (conflict.teacher === o.teacher)
        fail(
          409,
          "TEACHER_CONFLICT",
          "The assigned teacher already has " +
            conflict.code +
            " during this time.",
        );
      if (conflict.program === o.program && conflict.batch === o.batch)
        fail(
          409,
          "COHORT_CONFLICT",
          "This program and batch already have " +
            conflict.code +
            " during this time.",
        );
      if (conflict.shared_student)
        fail(
          409,
          "STUDENT_CONFLICT",
          "An enrolled student has another class during this time.",
        );
    }
    await db.execute(
      "INSERT INTO timetable(offering,room,slot,published) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE room=VALUES(room),slot=VALUES(slot),published=VALUES(published)",
      [offering, room, slot, b.published],
    );
    await db.execute(
      "INSERT INTO routine_reviews(term,state,actor) VALUES(?,?,?)",
      [o.term, b.published ? "Published" : "Draft", req.user.id],
    );
    await audit(db, req.user.id, "MANUAL_ROUTINE_SAVED", "offerings", offering);
    if (b.published)
      await db.execute(
        "INSERT INTO notifications(recipient,message) SELECT DISTINCT r.student,? FROM registrations r LEFT JOIN notification_preferences p ON p.user_id=r.student WHERE r.offering=? AND r.status='Approved' AND COALESCE(p.academic,1)=1",
        [
          "Your published class routine has been updated. Check the weekly schedule.",
          offering,
        ],
      );
  });
  res.json({ data: { updated: true } });
});

studentServices.get("/policy", async (req, res) => {
  requireRole(req, "ADMIN");
  const p = await policy(pool);
  res.json({ data: { ...p, identity_fields: policyFields(p) } });
});
studentServices.put("/policy", async (req, res) => {
  requireRole(req, "ADMIN");
  const b = req.body ?? {};
  if (
    typeof b.identity_enabled !== "boolean" ||
    !Array.isArray(b.identity_fields) ||
    b.identity_fields.some((f) => !identityFields.includes(f)) ||
    new Set(b.identity_fields).size !== b.identity_fields.length ||
    (b.identity_enabled && !b.identity_fields.length) ||
    !Number.isInteger(b.identity_ttl_minutes) ||
    b.identity_ttl_minutes < 1 ||
    b.identity_ttl_minutes > 1440 ||
    typeof b.institution_name !== "string" ||
    !b.institution_name.trim() ||
    b.institution_name.trim().length > 140
  )
    fail(
      422,
      "INVALID_INPUT",
      "Set the institution name, approved ID fields and validity of 1–1440 minutes.",
    );
  await transaction(async (db) => {
    await db.execute(
      "UPDATE student_service_policy SET institution_name=?,identity_enabled=?,identity_fields=?,identity_ttl_minutes=?,updated_by=? WHERE id=1",
      [
        b.institution_name.trim(),
        b.identity_enabled,
        JSON.stringify(b.identity_fields),
        b.identity_ttl_minutes,
        req.user.id,
      ],
    );
    // A policy change invalidates previously shared references, including changes in public disclosure.
    await db.execute(
      "UPDATE student_identity_references SET revoked_at=CURRENT_TIMESTAMP WHERE revoked_at IS NULL",
    );
    await audit(
      db,
      req.user.id,
      "ID_POLICY_UPDATE",
      "student_service_policy",
      1,
    );
  });
  res.json({ data: { updated: true } });
});

studentServices.get("/digital-id", async (req, res) => {
  requireRole(req, "STUDENT");
  const p = await policy(pool),
    [identity] = await rows(pool, identityQuery, [req.user.id]);
  if (!identity) fail(404, "NOT_FOUND", "Student identity unavailable.");
  const active = identity.active === 1 && identity.status === "ACTIVE";
  const [reference] = await rows(
    pool,
    "SELECT expires_at FROM student_identity_references WHERE student=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP ORDER BY id DESC LIMIT 1",
    [req.user.id],
  );
  res.json({
    data: {
      available: Boolean(p.identity_enabled && active),
      identity: {
        name: identity.name,
        student_no: identity.student_no,
        program: identity.program,
        status: identity.status,
      },
      card: reference ? { expires_at: reference.expires_at } : null,
      message: !p.identity_enabled
        ? "The university has not enabled digital ID verification yet."
        : !active
          ? "Digital ID is available only for an active student account."
          : "Create a temporary verification QR code. Creating another code replaces your previous code.",
    },
  });
});
studentServices.post(
  "/digital-id",
  rateLimit({ windowMs: 60000, limit: 10 }),
  async (req, res) => {
    requireRole(req, "STUDENT");
    const origin = process.env.APP_ORIGIN;
    let verification_url;
    const token = randomBytes(32).toString("hex");
    try {
      const parsed = new URL(origin);
      if (
        !["http:", "https:"].includes(parsed.protocol) ||
        parsed.username ||
        parsed.password
      )
        throw Error("Invalid portal origin");
      verification_url = new URL(
        "/#verify-student-id?token=" + token,
        parsed.origin,
      ).href;
    } catch {
      fail(
        503,
        "CONFIGURATION_REQUIRED",
        "The portal address must be configured before an ID can be shared.",
      );
    }
    const qr_data_url = await QRCode.toDataURL(verification_url, {
      width: 256,
      margin: 4,
      errorCorrectionLevel: "M",
    });
    const card = await transaction(async (db) => {
      const [p] = await rows(
        db,
        "SELECT * FROM student_service_policy WHERE id=1 FOR UPDATE",
      );
      const [identity] = await rows(db, identityQuery + " FOR UPDATE", [
        req.user.id,
      ]);
      if (!p.identity_enabled)
        fail(
          409,
          "POLICY_REQUIRED",
          "The university has not enabled digital ID verification yet.",
        );
      if (!identity || identity.active !== 1 || identity.status !== "ACTIVE")
        fail(403, "INACTIVE_STUDENT", "An active student account is required.");
      await db.execute(
        "UPDATE student_identity_references SET revoked_at=CURRENT_TIMESTAMP WHERE student=? AND revoked_at IS NULL",
        [req.user.id],
      );
      const [created] = await db.execute(
        "INSERT INTO student_identity_references(student,token_hash,expires_at) VALUES(?,?,TIMESTAMPADD(MINUTE,?,CURRENT_TIMESTAMP))",
        [req.user.id, digest(token), p.identity_ttl_minutes],
      );
      const [reference] = await rows(
        db,
        "SELECT expires_at FROM student_identity_references WHERE id=?",
        [created.insertId],
      );
      await audit(
        db,
        req.user.id,
        "DIGITAL_ID_ISSUED",
        "student_identity_references",
        created.insertId,
      );
      return reference;
    });
    // The browser page is the scan destination. The token contains no student information.
    res
      .status(201)
      .json({ data: { ...card, token, verification_url, qr_data_url } });
  },
);
studentServices.delete("/digital-id", async (req, res) => {
  requireRole(req, "STUDENT");
  await transaction(async (db) => {
    await db.execute(
      "UPDATE student_identity_references SET revoked_at=CURRENT_TIMESTAMP WHERE student=? AND revoked_at IS NULL",
      [req.user.id],
    );
    await audit(db, req.user.id, "DIGITAL_ID_REVOKED", "students", req.user.id);
  });
  res.json({ data: { revoked: true } });
});
publicStudentIdentity.get(
  "/student-id/verify",
  rateLimit({ windowMs: 60000, limit: 30 }),
  async (req, res) => {
    const token = req.query.token;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token))
      fail(
        404,
        "INVALID_ID",
        "This student ID is invalid or no longer available.",
      );
    const p = await policy(pool);
    const [reference] = await rows(
      pool,
      "SELECT id,student,expires_at FROM student_identity_references WHERE token_hash=? AND revoked_at IS NULL AND expires_at>CURRENT_TIMESTAMP",
      [digest(token)],
    );
    if (!p.identity_enabled || !reference)
      fail(
        404,
        "INVALID_ID",
        "This student ID is invalid or no longer available.",
      );
    const [identity] = await rows(pool, identityQuery, [reference.student]);
    if (!identity || identity.active !== 1 || identity.status !== "ACTIVE")
      fail(
        404,
        "INVALID_ID",
        "This student ID is invalid or no longer available.",
      );
    await audit(
      pool,
      reference.student,
      "DIGITAL_ID_VERIFIED",
      "student_identity_references",
      reference.id,
    );
    res.setHeader("Referrer-Policy", "no-referrer");
    res.json({
      data: {
        valid: true,
        institution: p.institution_name,
        expires_at: reference.expires_at,
        identity: Object.fromEntries(
          policyFields(p).map((key) => [key, identity[key]]),
        ),
      },
    });
  },
);

const materialScope = (req) =>
  req.user.role === "ADMIN"
    ? ["1=1", []]
    : req.user.role === "TEACHER"
      ? ["o.teacher=?", [req.user.id]]
      : [
          "EXISTS(SELECT 1 FROM registrations r WHERE r.offering=o.id AND r.student=? AND r.status='Approved')",
          [req.user.id],
        ];
studentServices.get("/materials", async (req, res) => {
  requireRole(req, "STUDENT", "TEACHER", "ADMIN");
  const [scope, args] = materialScope(req);
  const semester = req.query.semester
    ? positive(req.query.semester, "semester")
    : null;
  const data = await rows(
    pool,
    `SELECT m.id,m.offering,m.title,m.url,c.code,p.kind,p.filename,p.created_at,(p.material IS NOT NULL) has_file FROM materials m JOIN offerings o ON o.id=m.offering JOIN courses c ON c.id=o.course LEFT JOIN protected_material_files p ON p.material=m.id WHERE ${scope}${semester ? " AND o.term=?" : ""} ORDER BY p.created_at DESC,m.id DESC`,
    semester ? [...args, semester] : args,
  );
  res.json({ data });
});
studentServices.post("/materials", async (req, res) => {
  requireRole(req, "TEACHER", "ADMIN");
  const b = req.body ?? {},
    offering = positive(b.offering, "course offering");
  if (
    typeof b.title !== "string" ||
    !b.title.trim() ||
    b.title.trim().length > 140 ||
    !["Syllabus", "Notes", "Material"].includes(b.kind) ||
    typeof b.data !== "string" ||
    b.data.length > 1400000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(b.data)
  )
    fail(
      422,
      "INVALID_INPUT",
      "Choose a course, material type, title and a PDF up to 1 MiB.",
    );
  const bytes = Buffer.from(b.data, "base64");
  if (
    !bytes.length ||
    bytes.length > 1048576 ||
    bytes.subarray(0, 5).toString() !== "%PDF-"
  )
    fail(422, "INVALID_FILE", "Choose a valid PDF up to 1 MiB.");
  const id = await transaction(async (db) => {
    const [o] = await rows(
      db,
      "SELECT teacher FROM offerings WHERE id=? FOR UPDATE",
      [offering],
    );
    if (!o || (req.user.role !== "ADMIN" && o.teacher !== req.user.id))
      fail(404, "NOT_FOUND", "Course offering unavailable.");
    const [created] = await db.execute(
      "INSERT INTO materials(offering,title,url) VALUES(?,?,'')",
      [offering, b.title.trim()],
    );
    await db.execute(
      "INSERT INTO protected_material_files(material,kind,filename,document,uploaded_by) VALUES(?,?,?,?,?)",
      [created.insertId, b.kind, randomUUID() + ".pdf", bytes, req.user.id],
    );
    await audit(
      db,
      req.user.id,
      "MATERIAL_UPLOADED",
      "materials",
      created.insertId,
    );
    return created.insertId;
  });
  res.status(201).json({ data: { id } });
});
studentServices.get("/materials/:id/file", async (req, res) => {
  requireRole(req, "STUDENT", "TEACHER", "ADMIN");
  const id = positive(req.params.id),
    [scope, args] = materialScope(req);
  const [file] = await rows(
    pool,
    `SELECT p.document,p.filename FROM protected_material_files p JOIN materials m ON m.id=p.material JOIN offerings o ON o.id=m.offering WHERE m.id=? AND ${scope}`,
    [id, ...args],
  );
  if (!file) fail(404, "NOT_FOUND", "Material unavailable for this account.");
  await audit(pool, req.user.id, "MATERIAL_DOWNLOADED", "materials", id);
  res.attachment(file.filename).type("application/pdf").send(file.document);
});

studentServices.put("/admit-card-permissions", async (req, res) => {
  requireRole(req, "ADMIN");
  const b = req.body ?? {},
    student = positive(b.student, "student"),
    semester = positive(b.semester, "semester");
  if (
    typeof b.approved !== "boolean" ||
    typeof b.note !== "string" ||
    !b.note.trim() ||
    b.note.length > 500
  )
    fail(
      422,
      "INVALID_INPUT",
      "Record an eligibility decision and its reason.",
    );
  await transaction(async (db) => {
    if (
      !(
        await rows(db, "SELECT user_id FROM students WHERE user_id=?", [
          student,
        ])
      ).length ||
      !(await rows(db, "SELECT id FROM semesters WHERE id=?", [semester]))
        .length
    )
      fail(404, "NOT_FOUND", "Student or semester unavailable.");
    await db.execute(
      "INSERT INTO admit_card_permissions(student,semester,approved,note,decided_by) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE approved=VALUES(approved),note=VALUES(note),decided_by=VALUES(decided_by)",
      [student, semester, b.approved, b.note.trim(), req.user.id],
    );
    await audit(
      db,
      req.user.id,
      "ADMIT_ELIGIBILITY_DECIDED",
      "students",
      student,
    );
  });
  res.json({ data: { updated: true } });
});

studentServices.get("/admit-card-status", async (req, res) => {
  requireRole(req, "STUDENT");
  const semester = positive(req.query.semester, "semester");
  const [decision] = await rows(
    pool,
    "SELECT approved FROM admit_card_permissions WHERE student=? AND semester=?",
    [req.user.id, semester],
  );
  const [{ count }] = await rows(
    pool,
    "SELECT COUNT(*) count FROM exam_schedules x JOIN offerings o ON o.id=x.offering WHERE o.term=? AND x.state='Published' AND EXISTS(SELECT 1 FROM registrations r WHERE r.offering=o.id AND r.student=? AND r.status='Approved')",
    [semester, req.user.id],
  );
  res.json({
    data: {
      approved: Boolean(decision?.approved && count),
      exam_count: count,
      message: !decision?.approved
        ? "Admit-card eligibility is awaiting university approval for this semester."
        : !count
          ? "No published examination schedule is available yet."
          : "Your admit card is approved and available for download.",
    },
  });
});

export async function renderStudentReport({
  title,
  institution,
  identity,
  subtitle,
  lines,
  reference,
}) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 52, bottom: 58, left: 48, right: 48 },
    bufferPages: true,
    info: { Title: title, Author: institution },
  });
  const chunks = [];
  const finished = new Promise((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  doc.registerFont(
    "Bengali",
    fileURLToPath(
      new URL("./assets/fonts/NotoSansBengali-Regular.ttf", import.meta.url),
    ),
  );
  const safe = (text) =>
    String(text ?? "Unavailable").replace(
      /[\u0000-\u0008\u000B-\u001F\u007F]/g,
      "",
    );
  // Keep institutional Bangla names intact and shape them using the bundled OFL font.
  const write = (value, bold = false) => {
    const segments = safe(value)
      .split(/([\u0980-\u09FF\u200C\u200D]+)/)
      .filter(Boolean);
    segments.forEach((segment, index) =>
      doc
        .font(
          /[\u0980-\u09FF]/.test(segment)
            ? "Bengali"
            : bold
              ? "Helvetica-Bold"
              : "Helvetica",
        )
        .text(segment, {
          width: 499,
          continued: index < segments.length - 1,
          lineGap: 3,
        }),
    );
  };
  doc.fillColor("#173f35").fontSize(20);
  write(institution, true);
  doc.moveDown(0.5).fillColor("#172d27").fontSize(17);
  write(title, true);
  doc.moveDown(0.5).fontSize(10).fillColor("#42564f");
  write(subtitle);
  doc.moveDown().fontSize(11).fillColor("#172d27");
  write(identity.name, true);
  doc.fontSize(10);
  write(`Student ID: ${identity.student_no}    Program: ${identity.program}`);
  doc.moveDown();
  for (const line of lines) {
    const height =
      doc
        .font("Helvetica")
        .heightOfString(safe(line).replace(/[\u0980-\u09FF]/g, "W"), {
          width: 499,
          lineGap: 3,
        }) + 10;
    if (doc.y + height > 760) doc.addPage();
    const y = doc.y;
    doc.fillColor("#172d27").fontSize(10);
    write(line);
    doc
      .moveTo(48, doc.y + 4)
      .lineTo(547, doc.y + 4)
      .strokeColor("#e2e9e6")
      .stroke();
    doc.y = Math.max(doc.y + 12, y + 26);
  }
  const range = doc.bufferedPageRange();
  for (let page = 0; page < range.count; page++) {
    doc.switchToPage(page);
    const bottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#51685d")
      .text(
        safe(`Portal copy | ${reference} | Page ${page + 1} of ${range.count}`),
        48,
        799,
        { width: 499, lineBreak: false },
      );
    doc.page.margins.bottom = bottom;
  }
  doc.end();
  return finished;
}

studentServices.get(
  "/reports/:kind",
  rateLimit({ windowMs: 60000, limit: 20 }),
  async (req, res) => {
    requireRole(req, "STUDENT");
    const titles = {
      transcript: "Academic Transcript",
      enrollment: "Enrollment Confirmation",
      "admit-card": "Examination Admit Card",
      gradesheet: "Semester Gradesheet",
      receipt: "Payment Receipt",
    };
    const kind = req.params.kind;
    if (!Object.hasOwn(titles, kind))
      fail(404, "NOT_FOUND", "Report unavailable.");
    const semester = req.query.semester
      ? positive(req.query.semester, "semester")
      : null;
    if (["enrollment", "admit-card", "gradesheet"].includes(kind) && !semester)
      fail(
        422,
        "SEMESTER_REQUIRED",
        "Select a semester before downloading this report.",
      );
    const report = await transaction(async (db) => {
      // All report queries share a consistent transaction snapshot.
      const [identity] = await rows(db, identityQuery, [req.user.id]);
      if (!identity) fail(404, "NOT_FOUND", "Student record unavailable.");
      const p = await policy(db);
      const [term] = semester
        ? await rows(db, "SELECT name FROM semesters WHERE id=?", [semester])
        : [];
      if (semester && !term) fail(404, "NOT_FOUND", "Semester unavailable.");
      let lines = [];
      if (kind === "transcript" || kind === "gradesheet") {
        const grades = await rows(
          db,
          `SELECT c.code,c.name,c.credits,o.course,t.name semester,g.mark,g.letter,g.points,g.points grade_points,g.state result_state,1 published FROM grade_publications g JOIN results result ON result.reg=g.reg JOIN registrations r ON r.id=g.reg JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN semesters t ON t.id=o.term WHERE r.student=? AND r.status='Approved' AND result.published=1 AND g.state IN ('Published','Locked')${kind === "gradesheet" ? " AND o.term=?" : ""} ORDER BY t.starts_on,c.code`,
          kind === "gradesheet" ? [req.user.id, semester] : [req.user.id],
        );
        lines = grades.map(
          (g) =>
            `${g.semester} | ${g.code} - ${g.name}\nCredits: ${g.credits}   Mark: ${g.mark}   Grade: ${g.letter}   Grade points: ${g.points}`,
        );
        if (grades.length) {
          const summary = performance(grades);
          if (kind === "gradesheet") {
            const cumulative = await rows(
              db,
              "SELECT o.course,c.credits,g.points grade_points,g.state result_state,1 published FROM grade_publications g JOIN results result ON result.reg=g.reg JOIN registrations r ON r.id=g.reg JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course WHERE r.student=? AND r.status='Approved' AND result.published=1 AND g.state IN ('Published','Locked')",
              [req.user.id],
            );
            lines.push(
              `Semester GPA: ${summary.cgpa.toFixed(2)}   Cumulative CGPA: ${performance(cumulative).cgpa.toFixed(2)}`,
            );
          } else
            lines.push(
              `Cumulative CGPA: ${summary.cgpa.toFixed(2)}   Earned credits: ${summary.earned}`,
            );
          lines.push(
            "This portal copy includes published academic results only.",
          );
        }
      } else if (kind === "enrollment") {
        const regs = await rows(
          db,
          "SELECT c.code,c.name,c.credits,o.section,u.name instructor FROM registrations r JOIN offerings o ON o.id=r.offering JOIN courses c ON c.id=o.course JOIN users u ON u.id=o.teacher WHERE r.student=? AND o.term=? AND r.status='Approved' ORDER BY c.code",
          [req.user.id, semester],
        );
        lines = regs.map(
          (r) =>
            `${r.code} - ${r.name}\nCredits: ${r.credits}   Section: ${r.section}   Instructor: ${r.instructor}`,
        );
      } else if (kind === "admit-card") {
        const [permission] = await rows(
          db,
          "SELECT approved FROM admit_card_permissions WHERE student=? AND semester=?",
          [req.user.id, semester],
        );
        if (!permission?.approved)
          fail(
            409,
            "ELIGIBILITY_PENDING",
            "Admit-card eligibility has not been approved by the university for this semester.",
          );
        const exams = await rows(
          db,
          "SELECT x.*,c.code,rm.name room FROM exam_schedules x JOIN offerings o ON o.id=x.offering JOIN courses c ON c.id=o.course JOIN rooms rm ON rm.id=x.room WHERE o.term=? AND x.state='Published' AND EXISTS(SELECT 1 FROM registrations r WHERE r.offering=o.id AND r.student=? AND r.status='Approved') ORDER BY x.exam_date,x.starts_at",
          [semester, req.user.id],
        );
        lines = exams.map(
          (e) =>
            `${e.code} | ${e.exam_type} | ${e.title}\n${e.exam_date}   ${e.starts_at} - ${e.ends_at}   Venue: ${e.room}`,
        );
      } else {
        const receipt = positive(req.query.receipt, "receipt");
        const [payment] = await rows(
          db,
          "SELECT p.*,i.label,rd.method FROM receipts p JOIN invoices i ON i.id=p.invoice LEFT JOIN receipt_details rd ON rd.receipt=p.id WHERE p.id=? AND i.student=? AND p.kind='Payment' AND COALESCE(rd.state,'Valid')='Valid'",
          [receipt, req.user.id],
        );
        if (!payment)
          fail(
            404,
            "NOT_FOUND",
            "Verified receipt unavailable for this account.",
          );
        lines = [
          `Receipt reference: ${payment.reference}`,
          `Invoice: ${payment.label}`,
          `Verified amount: BDT ${Number(payment.amount).toFixed(2)}`,
          `Payment method: ${payment.method ?? "Recorded by Accounts"}`,
          `Recorded: ${payment.recorded}`,
        ];
      }
      if (!lines.length)
        fail(
          409,
          "DATA_UNAVAILABLE",
          "Verified information for this report is not yet available.",
        );
      const reference = randomUUID();
      const buffer = await renderStudentReport({
        title: titles[kind],
        institution: p.institution_name,
        identity,
        subtitle: `${term?.name ?? "Published academic history"} | Generated ${new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" }).format(new Date())} (Asia/Dhaka)`,
        lines,
        reference,
      });
      await audit(db, req.user.id, "REPORT_GENERATED", kind, req.user.id);
      return buffer;
    });
    res
      .attachment(`${kind}-${req.user.id}.pdf`)
      .type("application/pdf")
      .send(report);
  },
);
