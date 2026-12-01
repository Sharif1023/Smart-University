import { studentModules } from "@/portals/student/navigation";

export function StudentDirectory() {
  return (
    <>
      <h1>Campus Services</h1>
      <p className="page-description">
        Need something else? Find it here in a few simple groups.
      </p>
      {[
        {title:"Study & records", keys:["reports","evaluations","advising","thesis","graduation"]},
        {title:"Campus & support", keys:["notices","library","helpdesk"]},
        {title:"My university account", keys:["email","digital-id","notifications"]},
      ].map((group) => <section className="campus-service-group" key={group.title}><h2>{group.title}</h2><div className="student-service-grid">
        {group.keys.map((key) => studentModules.find((module) => module.key === key) || {key:"notifications",title:"Notifications",description:"Read your personal university updates."}).map((module) => (
          <a
            className="student-service-card"
            key={module.key}
            href={"#/student/" + module.key}
          >
            <h2>
              {module.title}
              <span aria-hidden="true">↗</span>
            </h2>
            <p>{module.description}</p>
          </a>
        ))}
      </div></section>)}
    </>
  );
}
