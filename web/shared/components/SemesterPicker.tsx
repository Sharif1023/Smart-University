import {useEffect} from "react";
import {useLoad,useSemesterId,setSemesterId} from "@/shared";
type SemesterOption = {
  id: number;
  code: string;
  name: string;
  starts_on: string;
  ends_on: string;
  semester_number?: number;
};
export default function SemesterPicker({ staff = false }: { staff?: boolean }) {
  const semesterId = useSemesterId();
  const { data } = useLoad<{
    semesters: SemesterOption[];
    current: number | null;
  }>("/operations/semesters");
  useEffect(() => {
    if (!data?.semesters.length) return;
    const selected = data.semesters.some((s) => String(s.id) === semesterId)
      ? semesterId
      : String(data.current ?? data.semesters[0].id);
    if (selected !== semesterId) setSemesterId(selected);
  }, [data, semesterId]);
  if (!data?.semesters.length) return null;
  const selected = semesterId || String(data.current ?? data.semesters[0].id);
  return (
    <label className="semester-picker">
      <span>Semester</span>
      <select
        aria-label="Choose semester"
        value={selected}
        onChange={(event) => setSemesterId(event.target.value)}
      >
        {data.semesters.map((semester) => (
          <option key={semester.id} value={semester.id}>
            {staff ? semester.name + " · " + semester.code : semester.semester_number ? "Semester " + semester.semester_number : semester.name + " · " + semester.code}{semester.id === data.current ? " (Current)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
