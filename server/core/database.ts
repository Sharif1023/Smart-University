import mysql from "mysql2/promise";
import { asAppError, type DatabaseConnection, type DatabasePool } from "../types.ts";

const client = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || "smart_university",
  user: process.env.DB_USER || "campus",
  password: process.env.DB_PASSWORD ?? "local-campus-dev",
  waitForConnections: true,
  connectionLimit: 8,
  queueLimit: 0,
  connectTimeout: 5000,
  timezone: "+06:00",
  dateStrings: true,
  decimalNumbers: true,
});

client.on("connection", (connection) => {
  connection.query("SET time_zone = '+06:00'");
});

client.on("enqueue", () => {
  console.warn("MySQL pool is waiting for an available connection.");
});

// mysql2 returns SQL-dependent row arrays or mutation headers. The adapter only
// supplies generic projection types; every call still uses the original client.
export const pool = client as unknown as DatabasePool;

export async function transaction<T>(fn: (db: DatabaseConnection) => Promise<T>): Promise<T> {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await fn(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      asAppError(error).rollbackError = rollbackError;
    }
    throw error;
  } finally {
    connection.release();
  }
}
