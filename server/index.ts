import type {Server} from "node:http";
import {asAppError} from "./types.ts";
import app from "./app.ts";
import { pool } from "./core/database.ts";
try {
  await pool.query("SELECT 1");
  const [[schema]] = await pool.query(
    "SELECT COUNT(*) AS ready FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('users','schema_migrations','profile_update_requests','course_evaluation_periods','course_evaluation_responses','advising_meetings','university_email_accounts','university_email_policy','program_curricula','curriculum_requirements','protected_material_files','student_service_policy','student_identity_references','admit_card_permissions','study_plan_semesters','registration_details')",
  );
  if (Number(schema.ready) !== 16)
    throw Error(
      "Database schema is not initialized. Run `npm.cmd run db:setup` first.",
    );
} catch (cause) {
  const error = asAppError(cause);
  console.error("MySQL connection or schema check failed:", error.message);
  await pool.end();
  process.exit(1);
}
const requestedPort = Number(process.env.PORT || 4000);
if (
  !Number.isInteger(requestedPort) ||
  requestedPort < 1 ||
  requestedPort > 65535
)
  throw Error("PORT in .env must be between 1 and 65535.");
const host = process.env.HOST || "127.0.0.1";
let server: Server | undefined;
let port = requestedPort;
for (let attempt = 0; attempt < 20 && port <= 65535; attempt += 1, port += 1) {
  try {
    server = await new Promise<Server>((resolve, reject) => {
      const candidate = app.listen(port, host);
      candidate.once("listening", () => resolve(candidate));
      candidate.once("error", reject);
    });
    break;
  } catch (cause) {
    const error = asAppError(cause);
    if (error.code !== "EADDRINUSE" || attempt === 19) throw error;
  }
}
if (!server) throw Error("No available application port was found.");
const runningServer = server;
process.env.PORT = String(port);
const defaultOrigins = [
  `http://localhost:${requestedPort}`,
  `http://127.0.0.1:${requestedPort}`,
];
if (!process.env.APP_ORIGIN)
  process.env.APP_ORIGIN = `http://localhost:${port}`;
else if (
  port !== requestedPort &&
  defaultOrigins.includes(process.env.APP_ORIGIN)
) {
  const origin = new URL(process.env.APP_ORIGIN);
  origin.port = String(port);
  process.env.APP_ORIGIN = origin.origin;
}
if (port !== requestedPort)
  console.log(`Port ${requestedPort} is busy; using ${port} instead.`);
console.log(`Campus API ready at http://localhost:${port}`);
for (const sig of ["SIGINT", "SIGTERM"])
  process.on(sig, () =>
    runningServer.close(async () => {
      await pool.end();
      process.exit(0);
    }),
  );
