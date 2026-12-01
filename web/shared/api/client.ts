export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<{ data: T; meta?: { total: number } }> {
  const res = await fetch("/api/v1" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/login"))
      window.dispatchEvent(new Event("signed-out"));
    const message = json.error?.message || "Request failed.";
    const reference = json.error?.requestId;
    throw Error(
      res.status >= 500 && reference
        ? `${message} (Reference: ${reference})`
        : message,
    );
  }
  return json;
}
export async function downloadFile(path: string, filename: string) {
  const response = await fetch("/api/v1" + path);
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    if (response.status === 401) window.dispatchEvent(new Event("signed-out"));
    throw Error(
      result.error?.message || "The document could not be downloaded.",
    );
  }
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.replace(/[\\/:*?"<>|]/g, "-");
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
