import express, {type ErrorRequestHandler} from "express";
import {asAppError} from "./types.ts";
import helmet from "helmet";
import {randomUUID} from "node:crypto";
import {fileURLToPath} from "node:url";
import {existsSync} from "node:fs";
import {pool} from "./core/database.ts";
import {fail} from "./core/security.ts";
import {publicAuth,auth} from "./modules/auth/auth.routes.ts";
import {requireSession} from "./modules/auth/session.ts";
import {studentProfile} from "./modules/student/profile.routes.ts";
import {overview} from "./modules/staff/overview.routes.ts";
import {personal} from "./modules/student/personal.routes.ts";
import {studentPortal} from "./modules/student/portal.routes.ts";
import {studentServices,publicStudentIdentity} from "./modules/student/services.routes.ts";
import {studentCourses} from "./modules/student/courses.routes.ts";
import {studentThesis} from "./modules/student/thesis.routes.ts";
import {adminStudents} from "./modules/admin/students.routes.ts";
import {catalogRouter} from "./modules/admin/catalog.routes.ts";
import {staffInbox} from "./modules/staff/inbox.routes.ts";
import {operations} from "./modules/staff/operations/workspace.ts";
const app = express();
app.disable("x-powered-by");
app.use(
  helmet({ contentSecurityPolicy: { directives: { frameSrc: ["'self'", "blob:"] } } }),
  (req, res, next) => {
    req.requestId = randomUUID();
    res.setHeader("X-Request-ID", req.requestId);
    if (req.path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store");
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        req.headers.origin &&
        req.headers.origin !== process.env.APP_ORIGIN
      )
        return fail(403, "ORIGIN_DENIED", "Unrecognized application origin.");
    }
    next();
  },
  express.json({ limit: "2mb" }),
);
const api = express.Router();
app.use("/api/v1", api);
api.get("/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ data: { status: "ok" } });
});
api.use("/auth",publicAuth);
api.use(publicStudentIdentity);
api.use(requireSession);
api.use("/auth",auth);
api.use("/profile",studentProfile);
api.use("/overview",overview);
api.use(personal);
api.use("/student-portal", studentPortal);
api.use("/student-services", studentServices);
api.use("/student-courses", studentCourses);
api.use("/student-thesis", studentThesis);
api.use("/admin-students", adminStudents);
api.use("/staff-inbox", staffInbox);
api.use("/operations", operations);
api.use("/catalog", catalogRouter());
app.use("/api", (req, res) => fail(404, "NOT_FOUND", "Endpoint not found."));
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
if (existsSync(dist + "index.html")) {
  app.use(express.static(dist));
  app.get("/{*path}", (req, res) => res.sendFile(dist + "index.html"));
}
const handleError: ErrorRequestHandler = (cause: unknown, req, res, next) => {
  const error = asAppError(cause);
  if (res.headersSent) return next(error);
  const duplicate = error.code === "ER_DUP_ENTRY";
  const relatedRecord = [
    "ER_NO_REFERENCED_ROW_2",
    "ER_ROW_IS_REFERENCED_2",
  ].includes(error.code || "");
  const conflict = duplicate || relatedRecord || error.status === 409;
  const status = conflict ? 409 : error.status || 500;
  if (status >= 500) {
    const diagnostic: {requestId: string; method: string; path: string; code?: string; message?: string; stack?: string} = {
      requestId: req.requestId,
      method: req.method,
      path: req.path,
      code: error.code || error.name,
    };
    if (process.env.NODE_ENV !== "production") {
      diagnostic.message = error.message;
      diagnostic.stack = error.stack;
    }
    console.error("API request failed:", diagnostic);
  }
  res.status(status).json({
    error: {
      code:
        status === 409
          ? duplicate
            ? "DUPLICATE"
            : relatedRecord
              ? "RELATED_RECORD"
              : error.code || "CONFLICT"
          : status >= 500
            ? "INTERNAL_ERROR"
            : error.code || "INVALID_REQUEST",
      message:
        status === 409
          ? duplicate
            ? "This code is already in use."
            : relatedRecord
              ? "A related record prevents this change."
              : error.status === 409
                ? error.message
                : "The request conflicts with the current record."
          : status >= 500
            ? "The server could not complete this request."
            : error.message,
      details: error.details ?? [],
      requestId: req.requestId,
    },
  });
};
app.use(handleError);
export default app;
