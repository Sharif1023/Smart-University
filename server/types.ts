import type { FieldPacket, ResultSetHeader } from "mysql2/promise";

export type UserRole = "ADMIN" | "STUDENT" | "TEACHER" | "ADVISOR" | "ACCOUNTS_OFFICER" | "LIBRARIAN" | "THESIS_SUPERVISOR";

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

// SQL projections are dynamic throughout the existing ERP query layer. This is
// its single permissive data boundary; domain interfaces can narrow each query.
export type SqlRow = Record<string, any>;
export type SqlParams = readonly unknown[];
export type SqlMutationResult = ResultSetHeader;

export interface DatabaseExecutor {
  query<T = SqlRow[]>(sql: string, values?: SqlParams): Promise<[T, FieldPacket[]]>;
  execute<T = SqlRow[]>(sql: string, values?: SqlParams): Promise<[T, FieldPacket[]]>;
}

export interface DatabaseConnection extends DatabaseExecutor {
  beginTransaction(): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  release(): void;
}

export interface DatabasePool extends DatabaseExecutor {
  getConnection(): Promise<DatabaseConnection>;
  end(): Promise<void>;
}

export interface AppError extends Error {
  status?: number;
  code?: string;
  details?: unknown;
  rollbackError?: unknown;
  scriptFile?: string;
  statementNumber?: number;
}

export function asAppError(value: unknown): AppError {
  return value instanceof Error ? value : new Error(String(value), { cause: value });
}

declare global {
  namespace Express {
    interface Request {
      // Protected routers are mounted after requireSession in app.ts.
      user: User;
      sessionHash: string;
      requestId: string;
    }
  }
}
