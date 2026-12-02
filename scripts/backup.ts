import type {Connection, RowDataPacket} from "mysql2/promise";
import {asAppError} from "../server/types.ts";
interface BackupManifest {database: string; createdAt: string; sha256: string; counts: Record<string, number>}
import { spawn } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function databaseName(value: unknown): string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_]{1,64}$/.test(value))
    throw Error(
      "Use a database name containing only letters, numbers and underscores.",
    );
  return value;
}
export function restoreName(value: string, source: string) {
  databaseName(value);
  if (!value.endsWith("_test") || value.toLowerCase() === source.toLowerCase())
    throw Error(
      "Restore verification requires a different database ending in _test.",
    );
  return value;
}
export function sameCounts(expected: Record<string, number>, actual: Record<string, number>) {
  return (
    JSON.stringify(Object.entries(expected).sort()) ===
    JSON.stringify(Object.entries(actual).sort())
  );
}
async function executable(configured: string | undefined, windowsName: string, fallback: string) {
  if (configured) {
    await access(configured);
    return configured;
  }
  const xampp = "C:\\xampp\\mysql\\bin\\" + windowsName + ".exe";
  if (process.platform === "win32") {
    try {
      await access(xampp);
      return xampp;
    } catch {
      /* Use PATH when XAMPP is absent. */
    }
  }
  return fallback;
}
async function command(binary: string, args: string[], input: string | null, output: string | null, password: string) {
  const child = spawn(binary, args, {
    windowsHide: true,
    env: { ...process.env, MYSQL_PWD: password },
    stdio: [input ? "pipe" : "ignore", output ? "pipe" : "ignore", "pipe"],
  });
  let diagnostic = "";
  child.stderr!.on("data", (chunk) => {
    diagnostic += chunk.toString();
  });
  const finished = new Promise<void>((resolveCommand, reject) => {
    child.once("error", reject);
    child.once("close", (code) =>
      code === 0
        ? resolveCommand()
        : reject(
            Error(
              "Database utility failed. Check connection and backup permissions.",
            ),
          ),
    );
  });
  // Observe process completion together with streams so neither rejection is left unhandled.
  const tasks: Promise<unknown>[] = [finished];
  if (input) tasks.push(pipeline(createReadStream(input), child.stdin!));
  if (output)
    tasks.push(
      pipeline(
        child.stdout!,
        createWriteStream(output, { flags: "wx", mode: 0o600 }),
      ),
    );
  try {
    await Promise.all(tasks);
  } catch (cause) {
    const error = asAppError(cause);
    child.kill();
    // Utility output can contain SQL data. Never print it or credentials.
    if (diagnostic)
      error.message =
        "Database utility failed. Check connection, utility version and backup permissions.";
    throw error;
  }
}
async function checksum(path: string) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}
async function counts(connection: Connection, database: string) {
  const [tables] = await connection.execute<RowDataPacket[]>(
    "SELECT table_name name FROM information_schema.tables WHERE table_schema=? AND table_type='BASE TABLE' ORDER BY table_name",
    [database],
  );
  const totals: Record<string, number> = {};
  for (const { name } of tables) {
    const quoted = "`" + name.replaceAll("`", "``") + "`";
    const [[row]] = await connection.query<RowDataPacket[]>(
      "SELECT COUNT(*) n FROM `" + databaseName(database) + "`." + quoted,
    );
    totals[name] = Number(row.n);
  }
  return totals;
}
export async function main(argv = process.argv.slice(2)) {
  const mode = argv[0] ?? "create";
  if (!["create", "verify"].includes(mode))
    throw Error("Choose create or verify.");
  const mysql = (await import("mysql2/promise")).default;
  const source = databaseName(process.env.DB_NAME || "smart_university");
  const options = {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "campus",
    password: process.env.DB_PASSWORD ?? "local-campus-dev",
    database: source,
    connectTimeout: 5000,
  };
  const args = [
    "--host=" + options.host,
    "--port=" + options.port,
    "--user=" + options.user,
  ];
  const connection = await mysql.createConnection(options);
  try {
    let backupPath: string, manifest: BackupManifest;
    if (mode === "create") {
      const folder = resolve(".backups");
      await mkdir(folder, { recursive: true, mode: 0o700 });
      backupPath = resolve(
        folder,
        source +
          "-" +
          new Date().toISOString().replaceAll(/[:.]/g, "-") +
          ".sql",
      );
      const dump = await executable(
        process.env.BACKUP_DUMP_BIN,
        "mysqldump",
        "mysqldump",
      );
      const totals = await counts(connection, source);
      await command(
        dump,
        [
          ...args,
          "--single-transaction",
          "--quick",
          "--routines",
          "--triggers",
          "--hex-blob",
          "--skip-lock-tables",
          source,
        ],
        null,
        backupPath,
        options.password,
      );
      manifest = {
        database: source,
        createdAt: new Date().toISOString(),
        sha256: await checksum(backupPath),
        counts: totals,
      };
      await writeFile(
        backupPath + ".json",
        JSON.stringify(manifest, null, 2) + "\n",
        { flag: "wx", mode: 0o600 },
      );
      console.log("Backup created: " + backupPath);
      if (!argv.includes("--verify")) return;
    } else {
      const fileFlag = argv.indexOf("--file");
      if (fileFlag < 0 || !argv[fileFlag + 1])
        throw Error("Provide --file followed by the backup SQL path.");
      backupPath = resolve(argv[fileFlag + 1]);
      manifest = JSON.parse(await readFile(backupPath + ".json", "utf8"));
      if (
        manifest.database !== source ||
        manifest.sha256 !== (await checksum(backupPath))
      )
        throw Error(
          "The backup source or checksum does not match its manifest.",
        );
    }
    const targetFlag = argv.indexOf("--restore-database");
    const target = restoreName(
      targetFlag >= 0
        ? argv[targetFlag + 1]
        : "campus_restore_" + Date.now() + "_test",
      source,
    );
    const [[existing]] = await connection.execute<RowDataPacket[]>(
      "SELECT COUNT(*) n FROM information_schema.schemata WHERE schema_name=?",
      [target],
    );
    if (Number(existing.n))
      throw Error(
        "Restore target already exists. Choose a new _test database; existing databases are never overwritten.",
      );
    // Only a newly created verification database receives SQL. The source is never restored into.
    await connection.query(
      "CREATE DATABASE `" +
        target +
        "` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    const client = await executable(
      process.env.BACKUP_CLIENT_BIN,
      "mysql",
      "mysql",
    );
    await command(
      client,
      [...args, target],
      backupPath,
      null,
      options.password,
    );
    const restored = await counts(connection, target);
    if (!sameCounts(manifest.counts, restored))
      throw Error(
        "Restored table counts differ from the backup manifest. Keep the source database unchanged and investigate concurrent writes.",
      );
    const evidence = {
      backup: backupPath,
      sha256: manifest.sha256,
      verifiedAt: new Date().toISOString(),
      restoredDatabase: target,
      tableCount: Object.keys(restored).length,
      rowCount: Object.values(restored).reduce((sum, n) => sum + n, 0),
    };
    await writeFile(
      backupPath + ".verified.json",
      JSON.stringify(evidence, null, 2) + "\n",
      { flag: "wx", mode: 0o600 },
    );
    console.log(
      "Restore verified: " +
        target +
        " (" +
        evidence.tableCount +
        " tables, " +
        evidence.rowCount +
        " rows).",
    );
    console.log("Verification evidence: " + backupPath + ".verified.json");
  } finally {
    await connection.end();
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((cause: unknown) => {
    const error = asAppError(cause);
    console.error(
      "Backup operation failed: " +
        (error.code
          ? "Check database access and utility configuration (" +
            error.code +
            ")."
          : error.message),
    );
    process.exitCode = 1;
  });
}
