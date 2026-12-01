import { readFile } from "node:fs/promises";
import { pool } from "../server/db.js";
import { hashPassword } from "../server/security.js";
import { parseSqlStatements } from "./sql-statements.js";

// The same SQL file supports direct import and every launcher/setup mode.
async function runSql(connection, source) {
  for (const [index, statement] of parseSqlStatements(source).entries()) {
    try {
      await connection.query(statement);
    } catch (error) {
      error.scriptFile = "smart-university.sql";
      error.statementNumber = index + 1;
      throw error;
    }
  }
}

let connection;
try {
  const args = process.argv.slice(2);
  if (
    args.length > 1 ||
    args.some(
      (arg) => !["--schema-only", "--seed-only", "--local-start"].includes(arg),
    )
  )
    throw Error("Use no option, --schema-only, --seed-only, or --local-start.");
  const schemaOnly = args.includes("--schema-only");
  const seedOnly = args.includes("--seed-only");
  const localStart = args.includes("--local-start");
  const source = await readFile(
    new URL("./smart-university.sql", import.meta.url),
    "utf8",
  );
  const markers = [
    "-- @campus-section base-schema",
    "-- @campus-section schema-updates",
    "-- @campus-section demo-seed",
    "-- @campus-section student-demo",
    "-- @campus-section main-features-demo",
  ];
  const positions = markers.map((marker) => {
    const first = source.indexOf(marker);
    if (first < 0 || source.indexOf(marker, first + marker.length) >= 0)
      throw Error(
        "smart-university.sql must contain each setup section marker exactly once.",
      );
    return first;
  });
  if (!positions.every((position,index) => index === 0 || positions[index-1] < position))
    throw Error("smart-university.sql setup sections are out of order.");
  const preamble = source.slice(0, positions[0]);
  const schema = source.slice(positions[0], positions[1]);
  const updates = source.slice(positions[1], positions[2]);
  const seed = source.slice(positions[2], positions[3]);
  const studentDemo = source.slice(positions[3],positions[4]);
  const mainFeaturesDemo = source.slice(positions[4]);
  const demoPassword = process.env.DEMO_PASSWORD;
  let demoPasswordHash;
  if (!schemaOnly && !localStart && demoPassword) {
    if (demoPassword.length < 12 || demoPassword.length > 256)
      throw Error("DEMO_PASSWORD must be 12–256 characters before seeding.");
    demoPasswordHash = await hashPassword(demoPassword);
  }
  connection = await pool.getConnection();
  if (seedOnly) {
    const [[base]] = await connection.query(
      "SELECT COUNT(*) ready FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('users','students','programs','release_seeds')",
    );
    if (Number(base.ready) !== 4)
      throw Error(
        "Seed-only setup requires the existing base schema. Run db:setup or db:migrate first.",
      );
  }
  console.log(
    "Applying db/smart-university.sql (" +
      (schemaOnly
        ? "schema only"
        : seedOnly
          ? "seed with guarded updates"
          : localStart
            ? "local startup"
            : "schema and demo seed") +
      ") …",
  );
  // Keep guarded schema updates before seed-only runs, matching the existing launcher behavior.
  await runSql(connection, preamble + (seedOnly ? "" : schema) + updates);
  let applySeed = !schemaOnly;
  if (localStart) {
    const [[accounts]] = await connection.query(
      "SELECT COUNT(*) total FROM users",
    );
    applySeed = Number(accounts.total) === 0;
    if (applySeed && demoPassword) {
      if (demoPassword.length < 12 || demoPassword.length > 256)
        throw Error("DEMO_PASSWORD must be 12–256 characters before seeding.");
      demoPasswordHash = await hashPassword(demoPassword);
    }
  }
  if (applySeed) {
    await connection.execute("SET @campus_demo_password_hash=?", [
      demoPasswordHash ?? null,
    ]);
    await runSql(connection, seed);
  }
  // The current local student release is independent of the historical demo seed.
  // Upgrading an existing local demo applies this transaction once, preserving old users/data.
  if (!schemaOnly) {
    const [[release]] = await connection.query(
      "SELECT EXISTS(SELECT 1 FROM release_seeds WHERE version='student-demo-100-eight-v1') applied,EXISTS(SELECT 1 FROM users WHERE email='student@campus.test') demo_account",
    );
    if (!release.applied && release.demo_account) {
      if (!demoPasswordHash && demoPassword) {
        if (demoPassword.length < 12 || demoPassword.length > 256)
          throw Error("DEMO_PASSWORD must be 12–256 characters before seeding the local demo.");
        demoPasswordHash = await hashPassword(demoPassword);
      }
      await connection.execute("SET @campus_demo_password_hash=?", [demoPasswordHash ?? null]);
      console.log("Preparing the 100-student, eight-semester local demonstration …");
      await runSql(connection, studentDemo);
    }
    const [[mainRelease]] = await connection.query("SELECT EXISTS(SELECT 1 FROM release_seeds WHERE version='student-main-features-demo-v1') applied,EXISTS(SELECT 1 FROM release_seeds WHERE version='student-demo-100-eight-v1') student_demo");
    if (!mainRelease.applied && mainRelease.student_demo) {
      console.log("Preparing student thesis and advisor approval examples …");
      await runSql(connection, mainFeaturesDemo);
    }
  }
  console.log(
    !applySeed
      ? "MySQL schema is ready."
      : seedOnly
        ? "MySQL demo seed is ready."
        : "MySQL schema and demo seed are ready.",
  );
} catch (error) {
  if (connection) await connection.rollback().catch(() => {});
  const message =
    error.code === "ER_ACCESS_DENIED_ERROR"
      ? "MySQL rejected DB_USER/DB_PASSWORD. Check those values in .env; keep DB_PASSWORD= if your local account has no password."
      : error.code === "ECONNREFUSED"
        ? "Cannot connect to MySQL. Start its Windows service and check DB_HOST/DB_PORT in .env."
        : error.message;
  const location = error.scriptFile
    ? ` (${error.scriptFile}, statement ${error.statementNumber})`
    : "";
  console.error("Database setup failed" + location + ":", message);
  process.exitCode = 1;
} finally {
  connection?.release();
  await pool.end();
}
