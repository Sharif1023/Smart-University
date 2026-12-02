import assert from "node:assert/strict";
import test from "node:test";
import {parseSqlStatements} from "../db/sql-statements.ts";
import {databaseName, restoreName, sameCounts} from "../scripts/backup.ts";
import {digest, hashPassword, verifyPassword} from "../server/core/security.ts";
import {isIsoDate, isLocalTime, isSupportedProfileImage} from "../server/core/validation.ts";

test("SQL import keeps procedure bodies together across delimiter changes", () => {
  const statements = parseSqlStatements(`SET NAMES utf8mb4;
DELIMITER $$
CREATE PROCEDURE sample() BEGIN SELECT 'inside;value'; SELECT 2; END$$
CALL sample()$$
DELIMITER ;
SELECT 3;`);
  assert.equal(statements.length, 4);
  assert.match(statements[1], /SELECT 'inside;value'; SELECT 2; END$/);
  assert.equal(statements[2], "CALL sample()");
  assert.equal(statements[3], "SELECT 3");
});

test("SQL parser preserves quoted comments and escaped quotes", () => {
  const statements = parseSqlStatements("-- ignored\nSELECT 'a;#--b', 'it''s'; /* ; ignored */\nSELECT `name;column`; # end");
  assert.deepEqual(statements, ["SELECT 'a;#--b', 'it''s'", "SELECT `name;column`"]);
});

test("Date validation rejects impossible dates and accepts leap days", () => {
  assert.ok(isIsoDate("2024-02-29"));
  for (const value of ["2026-02-29", "2026-04-31", "2026-13-01", "02/12/2026", null])
    assert.equal(isIsoDate(value), false);
});

test("Local timetable times stay within one valid day", () => {
  for (const value of ["00:00", "23:59:59", "08:30"]) assert.ok(isLocalTime(value));
  for (const value of ["24:00", "12:60", "08:30:60", "8:30", null]) assert.equal(isLocalTime(value), false);
});

test("Profile images require matching signatures and a maximum of 1 MiB", () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(isSupportedProfileImage("image/png", png));
  assert.equal(isSupportedProfileImage("image/jpeg", png), false);
  assert.equal(isSupportedProfileImage("image/png", Buffer.from("not an image")), false);
  const tooLarge = Buffer.alloc(1048577); png.copy(tooLarge);
  assert.equal(isSupportedProfileImage("image/png", tooLarge), false);
});

test("Password hashes use unique salts and reject an incorrect password", async () => {
  const password = "RegressionTest2026!";
  const first = await hashPassword(password), second = await hashPassword(password);
  assert.notEqual(first, second);
  assert.ok(await verifyPassword(password, first));
  assert.equal(await verifyPassword("IncorrectPassword2026!", first), false);
});

test("Session digests are stable without exposing their token", () => {
  const token = "ab".repeat(32);
  assert.equal(digest(token), digest(token));
  assert.match(digest(token), /^[a-f0-9]{64}$/);
  assert.notEqual(digest(token), token);
  assert.notEqual(digest(token), digest("cd".repeat(32)));
});

test("Backup validation prevents restoring over the source or an unrelated database", () => {
  assert.equal(databaseName("campus_2026"), "campus_2026");
  for (const value of ["../campus", "campus;DROP", "campus-name", undefined]) assert.throws(() => databaseName(value));
  assert.equal(restoreName("campus_copy_test", "campus"), "campus_copy_test");
  assert.throws(() => restoreName("campus_test", "campus_test"));
  assert.throws(() => restoreName("production", "campus"));
});

test("Backup verification detects missing or changed table counts", () => {
  assert.ok(sameCounts({users: 100, students: 80}, {students: 80, users: 100}));
  assert.equal(sameCounts({users: 100}, {users: 99}), false);
  assert.equal(sameCounts({users: 100}, {users: 100, students: 80}), false);
});
