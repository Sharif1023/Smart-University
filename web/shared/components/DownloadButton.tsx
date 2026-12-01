import { type ReactNode, useState } from "react";
import { downloadFile, Status } from "@/shared";

export function DownloadButton({
  path,
  filename,
  children,
}: {
  path: string;
  filename: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    try {
      await downloadFile(path, filename);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="download-action">
      <button type="button" onClick={download} disabled={busy}>
        {busy ? "Preparing download…" : children}
      </button>
      {error && <Status error={error} />}
    </div>
  );
}
