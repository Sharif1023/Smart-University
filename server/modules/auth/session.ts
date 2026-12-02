import {pool} from "../../core/database.ts";
import {digest,fail} from "../../core/security.ts";
import type { CookieOptions, Request, Response, NextFunction } from "express";
import type { User } from "../../types.ts";
export const sessionCookie = "campus_session";
export const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
export async function requireSession(req: Request, res: Response, next: NextFunction) {
  const token = (req.headers.cookie || "")
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(sessionCookie + "="))
    ?.slice(sessionCookie.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token))
    fail(401, "UNAUTHENTICATED", "Please sign in.");
  req.sessionHash = digest(token);
  const [[user]] = await pool.execute<User[]>(
    "SELECT u.id,u.email,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at > CURRENT_TIMESTAMP AND u.active=1",
    [req.sessionHash],
  );
  if (!user) fail(401, "UNAUTHENTICATED", "Your session has ended.");
  req.user = user;
  next();
}
