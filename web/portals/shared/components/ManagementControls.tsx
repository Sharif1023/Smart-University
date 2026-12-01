import { useState, type FormEvent, type ReactNode } from "react";
import { api, Status } from "@/shared";

export type Option = {
  id: string | number;
  name?: string;
  code?: string;
  section?: string;
  semester?: string;
  course_name?: string;
};
export function SelectRecord({
  name,
  title,
  options,
}: {
  name: string;
  title: string;
  options: Option[];
}) {
  return (
    <label>
      {title}
      <select name={name} required defaultValue="">
        <option value="">
          {options.length ? "Choose a record" : "No eligible records"}
        </option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {[
              item.code,
              item.course_name ?? item.name,
              item.semester,
              item.section,
            ]
              .filter(Boolean)
              .join(" · ")}
          </option>
        ))}
      </select>
    </label>
  );
}
export function ManagementForm({
  title,
  endpoint,
  method = "POST",
  transform,
  children,
  saved,
}: {
  title: string;
  endpoint: string | ((values: FormData) => string);
  method?: string;
  transform: (values: FormData) => unknown | Promise<unknown>;
  children: ReactNode;
  saved?: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [failed, setFailed] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      await api(
        typeof endpoint === "string" ? endpoint : endpoint(values),
        method,
        await transform(values),
      );
      setFailed(false);
      setMessage("Saved successfully.");
      saved?.();
    } catch (e) {
      setFailed(true);
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="management-form panel">
      <summary>{title}</summary>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {children}
          <button className="primary">{busy ? "Saving…" : "Save"}</button>
        </fieldset>
        {message && (
          <Status error={failed ? message : undefined}>{message}</Status>
        )}
      </form>
    </details>
  );
}
export const strings = (values: FormData) =>
  Object.fromEntries([...values].map(([key, value]) => [key, String(value)]));

export function ManagementHeading({
  title = "Student portal management",
  tabs,
  active,
  select,
}: {
  title?: string;
  tabs: string[];
  active: string;
  select?: (tab: string) => void;
}) {
  return (
    <>
      <h1>{title}</h1>
      <p className="page-description">
        Maintain shared student service records and review authorized requests.
      </p>
      <div className="op-tabs">
        {tabs.map((tab) => (
          <button
            key={tab}
            aria-pressed={active === tab}
            onClick={() => select?.(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
    </>
  );
}
