import {roleName,Status,useLoad,type Row} from "@/shared";
// Staff use their shared account profile; students use portals/student/pages/Profile.
export default function Profile(){
 const {data,error,retry}=useLoad<Row>("/profile");
 if(!data)return <Status error={error} onRetry={retry}/>;
 const fields:Record<string,string>={name:"Full name",email:"Email",role:"Account role"};
 return <><h1>My profile</h1><section className="panel profile-card"><h2>University account</h2><dl>{Object.entries(fields).filter(([key])=>data[key]).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{key==="role"?roleName(String(data[key])):data[key]}</dd></div>)}</dl></section></>;
}
