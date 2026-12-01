import { type ReactNode } from "react";

export const money = (value: unknown, currency = "BDT") => currency + " " + Number(value ?? 0).toLocaleString("en-BD", { maximumFractionDigits: 2 });

export const shortTime = (value: unknown) => String(value ?? "").slice(0, 5);

export function friendlyDate(value: unknown) {
  const text = String(value ?? "");
  if (!text) return "Not scheduled";
  const date = new Date(text.slice(0, 10) + "T12:00:00Z");
  return Number.isNaN(date.getTime()) ? text : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function StatusPill({ children }: { children: ReactNode }) {
  const status = String(children ?? "").toLowerCase();
  return <span className={"student-status " + (/approved|enrolled|paid|published|present|completed|read|active|valid/.test(status) && !/unpaid|unread|inactive|not enrolled/.test(status) ? "positive" : /failed|rejected|absent|overdue|dropped|cancelled/.test(status) ? "negative" : "neutral")}>{children || "Awaiting update"}</span>;
}

export const shown = (value: unknown) => value == null ? "—" : String(value);

export const fixed = (value: unknown) => value == null ? "—" : Number(value).toFixed(2);

export const contribution = (mark: number | null, weight: number | null) => mark == null || weight == null ? null : Number(mark) * Number(weight) / 100;
