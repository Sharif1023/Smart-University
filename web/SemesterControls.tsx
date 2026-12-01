import { useEffect, useId, useState } from "react";
import { setSemesterId, Status, useLoad, useSemesterId } from "./shared";

export type SemesterOption = { id: number; code: string; name: string; semester_number?: number; starts_on: string; ends_on: string };
const filterStorageKey = "campus.semesterType";
const semesterFilters = ["All", "Current", "Completed", "Upcoming"];
function savedFilter() {
  try {
    const value = window.sessionStorage.getItem(filterStorageKey);
    return value && semesterFilters.includes(value) ? value : "All";
  } catch { return "All"; }
}
function rememberFilter(value: string) {
  try { window.sessionStorage.setItem(filterStorageKey, value); } catch { /* Filtering remains available without browser storage. */ }
}
export function useSemesterOptions() { return useLoad<{ semesters: SemesterOption[]; current: number | null }>("/operations/semesters"); }
export function semesterStatus(semester: SemesterOption, current?: number | null) {
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  if (semester.starts_on <= today && semester.ends_on >= today) return "Current";
  if (semester.ends_on < today) return "Completed";
  if (semester.starts_on > today) return "Upcoming";
  return semester.id === current ? "Current" : "Available";
}
export function semesterLabel(semester: SemesterOption, current?: number | null) {
  const start = new Date(semester.starts_on.slice(0, 10) + "T12:00:00Z"), end = new Date(semester.ends_on.slice(0, 10) + "T12:00:00Z");
  const month = (date: Date) => date.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
  const dates = Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ? "" : start.getUTCFullYear() === end.getUTCFullYear() ? month(start) + "–" + month(end) + " " + end.getUTCFullYear() : month(start) + " " + start.getUTCFullYear() + "–" + month(end) + " " + end.getUTCFullYear();
  const title = semester.semester_number ? "Semester " + semester.semester_number : semester.name;
  const detail = /^Semester\s+\d+$/i.test(semester.name.trim()) ? dates : semester.name === title ? dates : semester.name;
  return title + (detail ? " · " + detail : "") + " (" + semesterStatus(semester, current) + ")";
}
export default function SemesterControls({ onContinue, continueLabel = "Continue", showType = true }: { onContinue?: () => void; continueLabel?: string; showType?: boolean }) {
  const { data, error, retry } = useSemesterOptions();
  const selected = useSemesterId(), [filter, setFilter] = useState(savedFilter), controlId = useId();
  useEffect(() => {
    if (data?.semesters.length && !data.semesters.some((item) => String(item.id) === selected)) setSemesterId(String(data.current ?? data.semesters[0].id));
  }, [data, selected]);
  useEffect(() => {
    if (!data || filter === "All") return;
    const options = data.semesters.filter((item) => semesterStatus(item, data.current) === filter);
    if (options.length && data.semesters.some((item) => String(item.id) === selected) && !options.some((item) => String(item.id) === selected)) {
      setFilter("All"); rememberFilter("All");
    }
  }, [data, selected, filter]);
  if (!data) return <Status error={error} onRetry={retry} />;
  const semesters = data.semesters.filter((item) => filter === "All" || semesterStatus(item, data.current) === filter);
  function changeFilter(value: string) {
    setFilter(value); rememberFilter(value);
    const options = data!.semesters.filter((item) => value === "All" || semesterStatus(item, data!.current) === value);
    if (options.length && !options.some((item) => String(item.id) === selected)) setSemesterId(String(options[0].id));
  }
  return <div className="portal-filter-form">
    {showType && <div><label htmlFor={controlId + "-type"}>Semester type</label><select id={controlId + "-type"} value={filter} onChange={(event) => changeFilter(event.target.value)}><option value="All">All available semesters</option><option>Current</option><option>Completed</option><option>Upcoming</option></select></div>}
    <div><label htmlFor={controlId + "-semester"}>Select semester</label><select id={controlId + "-semester"} value={semesters.some((item) => String(item.id) === selected) ? selected : ""} disabled={!semesters.length} onChange={(event) => setSemesterId(event.target.value)}>{!semesters.length && <option value="">No {filter.toLowerCase()} semesters</option>}{semesters.map((item) => <option value={item.id} key={item.id}>{semesterLabel(item, data.current)}</option>)}</select></div>
    {onContinue && <button className="primary" onClick={onContinue} disabled={!semesters.some((item) => String(item.id) === selected)}>{continueLabel}</button>}
  </div>;
}
