import { type ReactNode } from "react";

export function SemesterNote({ children }: { children?: ReactNode }) {
  return (
    <p className="semester-help">
      {children ??
        "Use the semester selector above to view current or historical records."}
    </p>
  );
}
