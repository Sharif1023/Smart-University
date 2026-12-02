import {Router} from "express";
import {pool,transaction} from "../../core/database.ts";
import {fail} from "../../core/security.ts";
import {isSupportedProfileImage} from "../../core/validation.ts";
import {readBlob,writeBlob} from "../../core/blob.ts";
export const studentProfile=Router();
studentProfile.get("/", async (req, res) => {
  const [[student]] =
    req.user.role === "STUDENT"
      ? await pool.execute(
          "SELECT s.student_no,s.batch,s.status,p.name AS program,d.name AS department,term.name AS admission_session,advisor.advisor,staff.name AS advisor_name,sp.date_of_birth,sp.phone,sp.present_address,sp.permanent_address,sp.guardian_name,sp.guardian_phone,sp.emergency_name,sp.emergency_phone,(sp.photo_data IS NOT NULL) has_photo FROM students s JOIN programs p ON p.id=s.program_id JOIN departments d ON d.id=p.department_id LEFT JOIN student_details sd ON sd.student=s.user_id LEFT JOIN semesters term ON term.id=sd.admission LEFT JOIN advising advisor ON advisor.student=s.user_id LEFT JOIN users staff ON staff.id=advisor.advisor LEFT JOIN student_profiles sp ON sp.student=s.user_id WHERE s.user_id=?",
          [req.user.id],
        )
      : [[]];
  res.json({ data: { ...req.user, ...(student ?? {}) } });
});
studentProfile.get("/photo", async (req, res) => {
  if (req.user.role !== "STUDENT")
    fail(404, "NOT_FOUND", "Profile photo unavailable.");
  const photo = await transaction(async (db) => {
    const [[metadata]] = await db.execute(
      "SELECT photo_mime FROM student_profiles WHERE student=? AND photo_data IS NOT NULL",
      [req.user.id],
    );
    if (!metadata) fail(404, "NOT_FOUND", "No profile photo has been uploaded.");
    const data = await readBlob(db, { table: "student_profiles", column: "photo_data", key: "student", id: req.user.id });
    if (!data) fail(404, "NOT_FOUND", "No profile photo has been uploaded.");
    return { mime: metadata.photo_mime, data };
  });
  res.setHeader("Cache-Control", "private, no-store");
  res.type(photo.mime).send(photo.data);
});
studentProfile.put("/", async (req, res) => {
  if (req.user.role !== "STUDENT")
    fail(403, "FORBIDDEN", "Only students can edit these profile fields.");
  const body = req.body ?? {};
  const editable = [
    "phone",
    "present_address",
    "permanent_address",
    "emergency_name",
    "emergency_phone",
    "photo",
    "remove_photo",
  ];
  if (Object.keys(body).some((key) => !editable.includes(key)))
    fail(
      422,
      "REQUEST_REQUIRED",
      "Date of birth and guardian details require a profile update request. Institutional identity is maintained by the university.",
    );
  const field = (key: string, limit: number) => {
    const value = body[key];
    if (typeof value !== "string")
      fail(422, "INVALID_INPUT", "Check your contact and address fields.");
    const text = value.trim();
    if (text.length > limit)
      fail(422, "INVALID_INPUT", key.replaceAll("_", " ") + " is too long.");
    return text || null;
  };
  const values: Record<string, string | null> = {
    phone: field("phone", 32),
    present_address: field("present_address", 250),
    permanent_address: field("permanent_address", 250),
    emergency_name: field("emergency_name", 100),
    emergency_phone: field("emergency_phone", 32),
  };
  for (const key of ["phone", "emergency_phone"])
    if (values[key] && !/^[+\d() .-]{7,32}$/.test(values[key]))
      fail(422, "INVALID_INPUT", "Enter a valid phone number.");
  const upload = body.photo;
  let photoBytes = null;
  if (upload !== undefined) {
    if (
      !upload ||
      typeof upload.data !== "string" ||
      upload.data.length > 1400000 ||
      !/^[A-Za-z0-9+/]+=*$/.test(upload.data)
    )
      fail(422, "INVALID_INPUT", "Choose a supported image up to 1 MiB.");
    photoBytes = Buffer.from(upload.data, "base64");
    const mime = upload.mime,
      valid = isSupportedProfileImage(mime, photoBytes);
    if (!valid)
      fail(
        422,
        "INVALID_INPUT",
        "Use a valid JPG, PNG or WebP image up to 1 MiB.",
      );
  }
  if (body.remove_photo !== undefined && typeof body.remove_photo !== "boolean")
    fail(422, "INVALID_INPUT", "Invalid photo update.");
  await transaction(async (db) => {
    const [[exists]] = await db.execute(
      "SELECT user_id FROM students WHERE user_id=? FOR UPDATE",
      [req.user.id],
    );
    if (!exists) fail(404, "NOT_FOUND", "Student profile unavailable.");
    await db.execute(
      "INSERT INTO student_profiles(student,phone,present_address,permanent_address,emergency_name,emergency_phone) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE phone=VALUES(phone),present_address=VALUES(present_address),permanent_address=VALUES(permanent_address),emergency_name=VALUES(emergency_name),emergency_phone=VALUES(emergency_phone)",
      [
        req.user.id,
        values.phone,
        values.present_address,
        values.permanent_address,
        values.emergency_name,
        values.emergency_phone,
      ],
    );
    if (photoBytes) {
      await db.execute(
        "UPDATE student_profiles SET photo_mime=?,photo_data=? WHERE student=?",
        [upload.mime, Buffer.alloc(0), req.user.id],
      );
      await writeBlob(db, { table: "student_profiles", column: "photo_data", key: "student", id: req.user.id, data: photoBytes });
    } else if (body.remove_photo)
      await db.execute(
        "UPDATE student_profiles SET photo_mime=NULL,photo_data=NULL WHERE student=?",
        [req.user.id],
      );
    await db.execute(
      "INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,'STUDENT_PROFILE_UPDATE','student_profiles',?)",
      [req.user.id, req.user.id],
    );
  });
  res.json({ data: { updated: true } });
});
