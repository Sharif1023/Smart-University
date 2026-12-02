import {Router} from "express";
import {rateLimit} from "express-rate-limit";
import {randomBytes} from "node:crypto";
import {pool,transaction} from "../../core/database.ts";
import {digest,fail,hashPassword,verifyPassword} from "../../core/security.ts";
import {sessionCookie,cookieOptions} from "./session.ts";
export const publicAuth=Router();
export const auth=Router();
// Keep OPTIONS behind session validation, as in the original API assembly.
publicAuth.use((req,res,next)=>req.method==="OPTIONS"?next("router"):next());
const dummyHash = "0".repeat(32) + "." + "0".repeat(128);
publicAuth.post(
  "/login",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    skipSuccessfulRequests: true,
    handler: () => fail(429, "RATE_LIMIT", "Try signing in later."),
  }),
  async (req, res) => {
    const { email, password } = req.body ?? {};
    if (
      typeof email !== "string" ||
      email.length > 180 ||
      typeof password !== "string" ||
      password.length > 256
    )
      fail(400, "INVALID_INPUT", "Enter your email and password.");
    const { token, user } = await transaction(async (db) => {
      const [[row]] = await db.execute(
        "SELECT * FROM users WHERE email=? FOR UPDATE",
        [email.trim().toLowerCase()],
      );
      const valid = await verifyPassword(
        password,
        row?.password_hash || dummyHash,
      );
      if (!valid || !row?.active)
        fail(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
      const token = randomBytes(32).toString("hex");
      await db.execute(
        "DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP",
      );
      await db.execute(
        "INSERT INTO sessions VALUES (?,?,CURRENT_TIMESTAMP + INTERVAL 8 HOUR)",
        [digest(token), row.id],
      );
      await db.execute(
        "INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,'LOGIN','users',?)",
        [row.id, row.id],
      );
      return {
        token,
        user: { id: row.id, name: row.name, email: row.email, role: row.role },
      };
    });
    res
      .cookie(sessionCookie, token, { ...cookieOptions, maxAge: 8 * 3600000 })
      .json({ data: user });
  },
);
auth.get("/me", (req, res) => res.json({ data: req.user }));
auth.post("/logout", async (req, res) => {
  await transaction(async (db) => {
    await db.execute("DELETE FROM sessions WHERE token_hash=?", [
      req.sessionHash,
    ]);
    await db.execute(
      "INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES(?,'LOGOUT','users',?)",
      [req.user.id, req.user.id],
    );
  });
  res
    .clearCookie(sessionCookie, cookieOptions)
    .json({ data: { signedOut: true } });
});
auth.post("/password", async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (
    typeof currentPassword !== "string" ||
    currentPassword.length > 256 ||
    typeof newPassword !== "string" ||
    newPassword.length < 12 ||
    newPassword.length > 256 ||
    newPassword === currentPassword
  )
    fail(
      422,
      "INVALID_INPUT",
      "Choose a different password of 12–256 characters.",
    );
  await transaction(async (db) => {
    const [[user]] = await db.execute(
      "SELECT password_hash FROM users WHERE id=? FOR UPDATE",
      [req.user.id],
    );
    if (!(await verifyPassword(currentPassword, user.password_hash)))
      fail(422, "INVALID_PASSWORD", "Current password is incorrect.");
    await db.execute("UPDATE users SET password_hash=? WHERE id=?", [
      await hashPassword(newPassword),
      req.user.id,
    ]);
    await db.execute("DELETE FROM sessions WHERE user_id=?", [req.user.id]);
    await db.execute(
      "INSERT INTO audit_logs(actor_id,action,resource,record_id) VALUES (?,'PASSWORD_CHANGE','users',?)",
      [req.user.id, req.user.id],
    );
  });
  res
    .clearCookie(sessionCookie, cookieOptions)
    .json({ data: { signedOut: true } });
});
