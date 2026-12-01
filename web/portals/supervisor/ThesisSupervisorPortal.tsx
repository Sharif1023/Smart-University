import ThesisWorkspace from "@/features/thesis/ThesisWorkspace";
import { ManagementHeading } from "@/portals/shared/components/ManagementControls";

export default function ThesisSupervisorPortal() {
  return (
    <>
      <ManagementHeading
        title="Thesis supervision"
        tabs={["Thesis"]}
        active="Thesis"
      />
      <ThesisWorkspace />
    </>
  );
}
