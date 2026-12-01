import { useLoad, Status } from "@/shared";

export function VerifyStudentId() {
  const token =
    new URLSearchParams(location.hash.split("?")[1] ?? "").get("token") ?? "";
  const { data, error, retry } = useLoad<{
    valid: boolean;
    identity?: Record<string, string>;
    expires_at?: string;
    message?: string;
  }>("/student-id/verify?token=" + encodeURIComponent(token));
  return (
    <main className="public-verification">
      <section className="panel">
        <h1>Student ID verification</h1>
        {!data ? (
          <Status error={error} onRetry={retry} />
        ) : (
          <>
            <span className="status-pill">
              {data.valid ? "Valid university ID" : "Verification unavailable"}
            </span>
            <p>{data.message}</p>
            <dl>
              {Object.entries(data.identity ?? {}).map(([key, value]) => (
                <div key={key}>
                  <dt>{key.replaceAll("_", " ")}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            {data.expires_at && (
              <p>Valid until {data.expires_at.replace("T", " ")}</p>
            )}
          </>
        )}
        <p>
          <a href="#/overview">Open university portal →</a>
        </p>
      </section>
    </main>
  );
}
