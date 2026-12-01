import "@/portals/admin/styles/student-management.css";
import "@/portals/shared/requests/staff-inbox.css";
import "@/styles/global.css";
import "@/portals/student/styles/student-portal.css";
import {createRoot} from "react-dom/client";
import App from "@/app/App";
import ErrorBoundary from "@/app/ErrorBoundary";

createRoot(document.getElementById("root")!).render(<ErrorBoundary><App/></ErrorBoundary>);
