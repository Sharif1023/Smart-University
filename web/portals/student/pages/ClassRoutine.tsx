import { useStudentWorkspace, recordsIn } from "@/portals/student/components/StudentRecords";
import { useState, type ReactNode } from "react";
import { Status } from "@/shared";
import { shortTime } from "@/shared/components/RecordDisplay";
import { PageTabs, PortalTable } from "@/portals/student/components/AcademicTable";
import SemesterControls from "@/portals/student/components/SemesterControls";

export const days = ["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"];

export function ClassRoutine() {
  const { data, error, retry } = useStudentWorkspace(), [view, setView] = useState("Weekly timetable");
  if (!data) return <Status error={error} onRetry={retry} />;
  const classes = recordsIn(data, "Routine", "Weekly timetable"), boundaries = [...new Set(classes.flatMap((item) => [shortTime(item.start_time), shortTime(item.end_time)]))].sort();
  function dayCells(day: string) {
    const cells: ReactNode[] = []; let index = 0;
    while (index < boundaries.length - 1) {
      const time = boundaries[index], matches = classes.filter((item) => String(item.weekday).startsWith(day) && shortTime(item.start_time) <= time && shortTime(item.end_time) > time);
      let end = index + 1;
      if (matches.length) while (end < boundaries.length - 1 && classes.filter((item) => String(item.weekday).startsWith(day) && shortTime(item.start_time) <= boundaries[end] && shortTime(item.end_time) > boundaries[end]).map((item) => item.code + "-" + item.section).join() === matches.map((item) => item.code + "-" + item.section).join()) end++;
      cells.push(<td key={time} colSpan={end - index}>{matches.map((item, itemIndex) => <div className="routine-entry" key={itemIndex}><strong>{item.code}</strong><span>Section {item.section}</span><span>{item.instructor}</span><span>Room: {item.room_name}</span></div>)}</td>); index = end;
    }
    return cells;
  }
  return <><PageTabs items={["Weekly timetable", "List view"]} current={view} change={setView} label="Class routine view" /><SemesterControls /><p className="page-description">Published classes for the selected semester. Time zone: {data.settings.timezone_name}.</p>{!classes.length ? <Status>No class routine published for this semester.</Status> : view === "Weekly timetable" ? <div className="portal-table-wrap" tabIndex={0} role="region" aria-label="Weekly class timetable"><table className="portal-table routine-grid"><thead><tr><th scope="col">Day / time</th>{boundaries.slice(0, -1).map((time, index) => <th scope="col" key={time}>{time}–{boundaries[index + 1]}</th>)}</tr></thead><tbody>{days.map((day) => <tr key={day}><th scope="row">{day}</th>{dayCells(day)}</tr>)}</tbody></table></div> : <PortalTable headings={["Day", "Time", "Course", "Section", "Teacher", "Room"]}>{[...classes].sort((a, b) => days.indexOf(String(a.weekday)) - days.indexOf(String(b.weekday)) || String(a.start_time).localeCompare(String(b.start_time))).map((item, index) => <tr key={index}><td>{item.weekday}</td><td>{shortTime(item.start_time)}–{shortTime(item.end_time)}</td><td>{item.code}</td><td>{item.section}</td><td>{item.instructor}</td><td>{item.room_name}</td></tr>)}</PortalTable>}</>;
}
