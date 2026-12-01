import { Status, type User } from "@/shared";
import AdminPortalSettings from "@/portals/admin/pages/AdminPortalSettings";
import TeacherPortal from "@/portals/teacher/TeacherPortal";
import AdvisorPortal from "@/portals/advisor/AdvisorPortal";
import ThesisSupervisorPortal from "@/portals/supervisor/ThesisSupervisorPortal";

// Keep the existing management route while each role owns its own screens.
export default function PortalManagement({ user }: { user: User }) {
  if (user.role === "ADMIN") return <AdminPortalSettings user={user} />;
  if (user.role === "TEACHER") return <TeacherPortal user={user} />;
  if (user.role === "ADVISOR") return <AdvisorPortal user={user} />;
  if (user.role === "THESIS_SUPERVISOR") return <ThesisSupervisorPortal />;
  return <Status>This management page is unavailable for your role.</Status>;
}
