import { useLoad, useSemesterId, type User } from "@/shared";
import type { Workspace } from "@/portals/shared/operations/Operations";

export function useManagementWorkspace(user: User) {
  const semester = useSemesterId();
  const state = useLoad<Workspace>(
    "/operations?semester=" + encodeURIComponent(semester),
  );
  const assignedSections =
    state.data?.groups.Teaching?.tables.find(
      (table) => table.title === "My sections",
    )?.items ?? [];
  const offerings = (
    state.data?.groups.Registration?.tables.find(
      (table) => table.title === "Section directory",
    )?.items ?? []
  )
    .filter(
      (item) =>
        item.id &&
        (user.role !== "TEACHER" ||
          assignedSections.some(
            (section) => Number(section.id) === Number(item.id),
          )),
    )
    .map((item) => ({
      ...item,
      id: String(item.id),
      code: String(item.code),
      course_name: String(item.course_name),
      section: String(item.section),
      semester: String(item.semester),
    }));
  return { ...state, semester, offerings };
}
