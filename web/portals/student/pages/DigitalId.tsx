import { useLoad, api, Status } from "@/shared";
import { useState } from "react";

export type DigitalIdCard = {
  token?: string;
  expires_at: string;
  verification_url?: string;
  qr_data_url?: string;
};

export type DigitalIdData = {
  available: boolean;
  identity: Record<string, string>;
  card?: DigitalIdCard;
  message?: string;
};

export function DigitalId() {
  const { data, error, retry } = useLoad<DigitalIdData>(
    "/student-services/digital-id",
  );
  const [card, setCard] = useState<DigitalIdCard | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function change(method: string) {
    if (
      method === "DELETE" &&
      !window.confirm(
        "Revoke this student ID verification reference? Its QR code will stop working.",
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const result = await api<DigitalIdCard>(
        "/student-services/digital-id",
        method,
      );
      setCard(method === "DELETE" ? null : result.data);
      retry();
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  const currentCard = card ?? data.card;
  return (
    <>
      <p className="semester-help">
        The QR contains a temporary verification reference. Create a new
        reference when needed, and revoke it if it has been shared
        unintentionally.
      </p>
      <section className="digital-id-card panel">
        <div>
          <span className="login-eyebrow">DIGITAL STUDENT ID</span>
          <h2>Smart University</h2>
          <dl>
            {Object.entries(data.identity ?? {}).map(([key, value]) => (
              <div key={key}>
                <dt>{key.replaceAll("_", " ")}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {currentCard && (
          <div className="verification-code">
            {currentCard.qr_data_url ? (
              <img
                src={currentCard.qr_data_url}
                alt="QR code for this temporary student identity verification"
              />
            ) : (
              <p>Create a new reference to display its QR code.</p>
            )}
            <p>Valid until {currentCard.expires_at.replace("T", " ")}</p>
            {currentCard.verification_url && (
              <a
                href={currentCard.verification_url}
                target="_blank"
                rel="noreferrer"
              >
                Open verification result ↗
              </a>
            )}
          </div>
        )}
      </section>
      {data.message && <Status>{data.message}</Status>}
      {message && <Status error={message} />}
      {data.available && (
        <div className="inline-actions">
          <button
            className="primary"
            disabled={busy}
            onClick={() => change("POST")}
          >
            {busy
              ? "Updating…"
              : currentCard
                ? "Create a new verification QR"
                : "Create verification QR"}
          </button>
          {currentCard && (
            <button disabled={busy} onClick={() => change("DELETE")}>
              Revoke verification
            </button>
          )}
        </div>
      )}
    </>
  );
}
