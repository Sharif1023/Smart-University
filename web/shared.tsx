import { useEffect, useState, type ReactNode } from "react";
export type Row = Record<string, string | number | boolean>;
export type User = { id: number; name: string; email: string; role: string };
const semesterStorageKey = "campus.semester";
export function getSemesterId() {
  return window.localStorage.getItem(semesterStorageKey) ?? "";
}
export function setSemesterId(id: string) {
  window.localStorage.setItem(semesterStorageKey, id);
  window.dispatchEvent(new CustomEvent("semester-change", { detail: id }));
}
export function useSemesterId() {
  const [id, setId] = useState(getSemesterId);
  useEffect(() => {
    const update = (event: Event) =>
      setId(
        event instanceof CustomEvent && typeof event.detail === "string"
          ? event.detail
          : getSemesterId(),
      );
    window.addEventListener("semester-change", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("semester-change", update);
      window.removeEventListener("storage", update);
    };
  }, []);
  return id;
}
export const models: Record<string, { title: string; fields: string[] }> = {
  departments: { title: "Departments", fields: [] },
  programs: { title: "Programs", fields: ["department_id", "credits"] },
  academic_years: { title: "Academic years", fields: ["starts_on", "ends_on"] },
  semesters: {
    title: "Semesters",
    fields: [
      "year_id",
      "starts_on",
      "ends_on",
      "opens_on",
      "closes_on",
      "drop_on",
    ],
  },
  courses: { title: "Courses", fields: ["department_id", "credits"] },
};
export const labels: Record<string, string> = {
  department_id: "Department",
  year_id: "Academic year",
  starts_on: "Start date",
  ends_on: "End date",
  opens_on: "Registration opens",
  closes_on: "Registration closes",
  drop_on: "Add/drop deadline",
  credits: "Credits",
  code: "Code",
  name: "Name",
};
export const roleName = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<{ data: T; meta?: { total: number } }> {
  const res = await fetch("/api/v1" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/login"))
      window.dispatchEvent(new Event("signed-out"));
    const message = json.error?.message || "Request failed.";
    const reference = json.error?.requestId;
    throw Error(
      res.status >= 500 && reference
        ? `${message} (Reference: ${reference})`
        : message,
    );
  }
  return json;
}
export function useLoad<T>(path: string, tick = 0) {
  const [attempt, setAttempt] = useState(0);
  const [state, set] = useState<{ data?: T; error?: string; total: number }>({
    total: 0,
  });
  useEffect(() => {
    let alive = true;
    set({ total: 0 });
    api<T>(path)
      .then((r) => {
        if (alive) set({ data: r.data, total: r.meta?.total ?? 0 });
      })
      .catch((e) => {
        if (alive) set({ error: e.message, total: 0 });
      });
    return () => {
      alive = false;
    };
  }, [path, tick, attempt]);
  return { ...state, retry: () => setAttempt((value) => value + 1) };
}
export function Status({
  error,
  children,
  onRetry,
}: {
  error?: string;
  children?: ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div className={error ? "status-message error" : "status-message muted"}>
      <p role={error ? "alert" : "status"}>{error || children || "Loading…"}</p>
      {error && onRetry && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
export async function downloadFile(path: string, filename: string) {
  const response = await fetch("/api/v1" + path);
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) window.dispatchEvent(new Event("signed-out"));
    throw Error(
      result.error?.message || "The document could not be downloaded.",
    );
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.replace(/[\\/:*?"<>|]/g, "-");
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Brand() {
  return (
    <div className="brand">
      <span className="crest" aria-hidden="true">
        U
      </span>
      <span>Campus Desk</span>
    </div>
  );
}
