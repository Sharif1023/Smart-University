import { scrypt, randomBytes, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import type { ScryptOptions } from "node:crypto";
const derive = promisify(scrypt) as (password: string, salt: string, length: number, options: ScryptOptions) => Promise<Buffer>;
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
export const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = await derive(password, salt, 64, options);
  return salt + "." + hash.toString("hex");
}
export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(".");
  const candidate = await derive(password, salt, 64, options);
  return timingSafeEqual(candidate, Buffer.from(hash, "hex"));
}
export function fail(status: number, code: string, message: string): never {
  throw Object.assign(new Error(message), { status, code });
}
