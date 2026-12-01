import { Status, useLoad } from "@/shared";
import {
  ManagementForm,
  SelectRecord,
  type Option,
} from "@/portals/shared/components/ManagementControls";

export function ManualRoutine() {
  const { data, error, retry } = useLoad<{
    offerings: (Option & { published: boolean })[];
    rooms: (Option & { capacity: number })[];
    slots: {
      id: number;
      weekday: string;
      start_time: string;
      end_time: string;
    }[];
    timezone: string;
    limitation: string;
  }>("/student-services/routine-options");
  if (!data) return <Status error={error} onRetry={retry} />;
  return (
    <ManagementForm
      title="Maintain a class routine manually"
      endpoint="/student-services/routine"
      method="PUT"
      saved={retry}
      transform={(values) => ({
        offering: Number(values.get("offering")),
        room: Number(values.get("room")),
        slot: Number(values.get("slot")),
        published: values.get("published") === "on",
      })}
    >
      <SelectRecord
        name="offering"
        title="Course offering"
        options={data.offerings}
      />
      <SelectRecord name="room" title="Classroom" options={data.rooms} />
      <label>
        Weekly class time ({data.timezone})
        <select name="slot" required defaultValue="">
          <option value="">Choose a time slot</option>
          {data.slots.map((slot) => (
            <option key={slot.id} value={slot.id}>
              {slot.weekday} · {slot.start_time}–{slot.end_time}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" name="published" />
        Publish this class meeting to students
      </label>
      <p className="muted">
        {data.limitation} Saving validates room availability, capacity and
        timetable conflicts.
      </p>
    </ManagementForm>
  );
}
