import {api,models,roleName,Status,useLoad,useSemesterId,type User,type Row} from "@/shared";
import {RoleOverview} from "@/portals/shared/ServiceLinks";
import {StudentWorkLink} from "@/portals/shared/requests/StaffInbox";
type Overview = {
  term: { name: string; starts_on: string; ends_on: string } | null;
  counts?: Record<string, number>;
  activity?: Row[];
};
export default function Dashboard({ user }: { user: User }) {
  const semesterId = useSemesterId();
  const { data, error, retry } = useLoad<Overview>(
    "/overview?semester=" + encodeURIComponent(semesterId),
  );
  return (
    <>
      <h1>{user.role === "STUDENT" ? "Dashboard" : "Workspace overview"}</h1>
      <section className="banner">
        <span>{roleName(user.role)} workspace</span>
        <a href="#/services" style={{ color: "inherit" }}>
          Open campus services →
        </a>
        <h2>Welcome, {user.name.split(" ")[0]}.</h2>
        {data && (
          <p>
            {data.term
              ? data.term.name +
                " · " +
                data.term.starts_on +
                " — " +
                data.term.ends_on
              : "No active semester today"}
          </p>
        )}
      </section>
      {user.role !== "STUDENT" && <StudentWorkLink admin={user.role === "ADMIN"} />}
      <RoleOverview user={user} />
      {!data ? (
        <Status error={error} onRetry={retry} />
      ) : (
        <>
          {data.counts && (
            <>
              <h2>Academic directory</h2>
              <div className="cards">
                {Object.entries(data.counts).map(([k, n]) => (
                  <a key={k} href={"#/" + k}>
                    <span>{models[k].title} ↗</span>
                    <strong>{n}</strong>
                    <small>Active records</small>
                  </a>
                ))}
              </div>
            </>
          )}
          {data.activity ? (
            <section className="panel">
              <h2>Recent activity</h2>
              {data.activity.length ? (
                data.activity.map((r) => (
                  <div className="activity" key={String(r.id)}>
                    <span>
                      <b>{r.name}</b> · {roleName(String(r.action))} ·{" "}
                      {String(r.resource).replaceAll("_", " ")} #{r.record_id}
                    </span>
                    <small>
                      {new Date(
                        String(r.created_at).replace(" ", "T") + "Z",
                      ).toLocaleString("en-GB", { timeZone: "Asia/Dhaka" })}
                    </small>
                  </div>
                ))
              ) : (
                <Status>Changes to academic records will appear here.</Status>
              )}
            </section>
          ) : (
            <section className="panel">
              <h2>My university record</h2>
              <p>View your account and academic details.</p>
              <a href="#/profile">Open my profile →</a>
            </section>
          )}
        </>
      )}
    </>
  );
}
