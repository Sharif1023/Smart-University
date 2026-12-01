import { useEffect, useState, type FormEvent } from "react";
import { api, Status, useLoad, type Row } from "@/shared";
import { ProfileRequests } from "@/portals/student/components/ProfileRequests";

const contactFields = ["phone", "present_address", "permanent_address", "emergency_name", "emergency_phone"];
const personalFields = { name: "Student Name", student_no: "Student ID", date_of_birth: "Date of Birth", email: "Account Email" };
const academicFields = { program: "Program", department: "Department", batch: "Batch", admission_session: "Admission Session", status: "Academic Status", advisor_name: "Academic Advisor" };

function Information({ data, fields }: { data: Row; fields: Record<string, string> }) {
  return <dl className="portal-details">{Object.entries(fields).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{String(data[key] || "Not recorded")}</dd></div>)}</dl>;
}

export default function StudentProfile({ logout, registration = false }: { logout: () => void; registration?: boolean }) {
  const [tab, setTab] = useState("personal"), [busy, setBusy] = useState(false), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  const { data, error, retry } = useLoad<Row>("/profile");
  useEffect(() => {setTab("personal"); setMessage("");}, [registration]);
  const tabs = registration ? [["personal", "Personal Information"], ["address", "Address Information"], ["academic", "Academic Record"], ["requests", "Correction Requests"]] : [["personal", "Personal Information"], ["address", "Address Information"], ["guardian", "Guardian Information"], ["photo", "Upload Photo"], ["password", "Change Password"], ["requests", "Correction Requests"]];
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!data) return;
    const form = event.currentTarget, values = new FormData(form);
    const body: Record<string, unknown> = Object.fromEntries(contactFields.map((key) => [key, values.has(key) ? String(values.get(key) ?? "") : String(data[key] ?? "")]));
    setBusy(true); setMessage(""); setFailed(false);
    try {
      const photo = values.get("photo");
      if (photo instanceof File && photo.size) {
        if (photo.size > 1048576 || !["image/jpeg", "image/png", "image/webp"].includes(photo.type)) throw Error("Use a JPG, PNG or WebP image up to 1 MiB.");
        const encoded = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(Error("The photo could not be read.")); reader.readAsDataURL(photo);
        });
        body.photo = { mime: photo.type, data: encoded };
      }
      body.remove_photo = values.get("remove_photo") === "on";
      await api("/profile", "PUT", body); setMessage(tab === "photo" ? "Profile photo updated." : "Your information has been saved.");
      window.dispatchEvent(new Event("profile-change")); retry();
    } catch (error) {setFailed(true); setMessage((error as Error).message);}
    finally {setBusy(false);}
  }
  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const values = new FormData(event.currentTarget);
    setFailed(false); setMessage("");
    if (values.get("newPassword") !== values.get("confirmPassword")) {setFailed(true); setMessage("The new passwords do not match."); return;}
    setBusy(true);
    try {await api("/auth/password", "POST", {currentPassword: values.get("currentPassword"), newPassword: values.get("newPassword")}); logout();}
    catch (error) {setFailed(true); setMessage((error as Error).message);}
    finally {setBusy(false);}
  }
  if (!data) return <Status error={error} onRetry={retry} />;
  const input = (key: string, label: string, maximum: number, telephone = false) => <label className="portal-form-row" key={key}>{label}<input name={key} type={telephone ? "tel" : "text"} maxLength={maximum} defaultValue={String(data[key] ?? "")} /></label>;
  return <>
    <h1>{registration ? "Edit Registration" : "Edit Profile"}</h1>
    <div className="portal-tabs" role="tablist" aria-label={registration ? "Registration information" : "Profile information"} onKeyDown={(event) => {
      if (busy || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const focused = (event.target as HTMLElement).closest<HTMLButtonElement>('[role="tab"]')?.id;
      const focusedIndex = tabs.findIndex(([key]) => "profile-tab-" + key === focused);
      const current = focusedIndex >= 0 ? focusedIndex : tabs.findIndex(([key]) => key === tab);
      const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      const key = tabs[next][0];
      setTab(key); setMessage("");
      document.getElementById("profile-tab-" + key)?.focus();
    }}>{tabs.map(([key, label]) => <button type="button" role="tab" id={"profile-tab-" + key} tabIndex={tab === key ? 0 : -1} aria-selected={tab === key} aria-controls={"profile-panel-" + key} key={key} disabled={busy} onClick={() => {setTab(key); setMessage("");}}>{label}</button>)}</div>
    <section key={tab} role="tabpanel" id={"profile-panel-" + tab} aria-labelledby={"profile-tab-" + tab}>
      {message && <Status error={failed ? message : undefined}>{message}</Status>}
      {tab === "personal" && <fieldset><legend>My Personal Information</legend><Information data={data} fields={personalFields} /><form className="portal-form" onSubmit={save}>{input("phone", "Contact Phone", 32, true)}<div className="portal-actions"><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save Contact Information"}</button></div></form><p className="portal-notice">Student identity and date of birth are maintained by the university. Use Correction Requests to request an approved correction.</p>{!registration && <Information data={data} fields={academicFields} />}</fieldset>}
      {tab === "address" && <fieldset><legend>Address and Emergency Contact</legend><form className="portal-form" onSubmit={save}><div className="portal-form-row"><label htmlFor="profile-present-address">Present Address</label><textarea id="profile-present-address" name="present_address" rows={3} maxLength={250} defaultValue={String(data.present_address ?? "")} /></div><div className="portal-form-row"><label htmlFor="profile-permanent-address">Permanent Address</label><textarea id="profile-permanent-address" name="permanent_address" rows={3} maxLength={250} defaultValue={String(data.permanent_address ?? "")} /></div>{input("emergency_name", "Emergency Contact Name", 100)}{input("emergency_phone", "Emergency Contact Phone", 32, true)}<div className="portal-actions"><button className="primary" disabled={busy}>{busy ? "Saving…" : "Save Address Information"}</button></div></form></fieldset>}
      {tab === "guardian" && <fieldset><legend>Guardian Information</legend><Information data={data} fields={{guardian_name: "Guardian Name", guardian_phone: "Guardian Phone"}} /><p className="portal-notice">Guardian details require university approval.</p><button type="button" onClick={() => setTab("requests")}>Request a Guardian Correction</button></fieldset>}
      {tab === "academic" && <fieldset><legend>Academic Registration Record</legend><Information data={data} fields={{student_no: "Student ID", ...academicFields}} /><p className="portal-notice">The university maintains your program, batch and admission record. Contact the helpdesk if these details need correction.</p><a href="#/student/enrollment">Open Semester Course Enrollment</a></fieldset>}
      {tab === "photo" && <fieldset><legend>Upload Profile Photo</legend>{data.has_photo ? <img className="profile-photo" src={"/api/v1/profile/photo?v=" + String(data.has_photo) + message.length} alt="Your current profile" /> : <p>No profile photo uploaded.</p>}<form className="portal-form" onSubmit={save}><label>Photo (JPG, PNG or WebP · up to 1 MiB)<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" /></label>{!!data.has_photo && <label className="inline-choice"><input type="checkbox" name="remove_photo" />Remove Current Photo</label>}<button className="primary" disabled={busy}>{busy ? "Saving…" : "Save Photo"}</button></form></fieldset>}
      {tab === "password" && <fieldset><legend>Change Account Password</legend><form className="portal-form" onSubmit={password}><label className="portal-form-row">Current Password<input type="password" name="currentPassword" autoComplete="current-password" required maxLength={256} /></label><label className="portal-form-row">New Password<input type="password" name="newPassword" autoComplete="new-password" required minLength={12} maxLength={256} /></label><label className="portal-form-row">Confirm New Password<input type="password" name="confirmPassword" autoComplete="new-password" required minLength={12} maxLength={256} /></label><p>Use at least 12 characters. You will sign in again after changing your password.</p><button className="primary" disabled={busy}>{busy ? "Updating…" : "Change Password"}</button></form></fieldset>}
      {tab === "requests" && <ProfileRequests />}
    </section>
  </>;
}
