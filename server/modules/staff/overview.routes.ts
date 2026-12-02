import { Router } from "express";
import { pool } from "../../core/database.ts";
import { visibleSemesters, selectSemester } from "../student/study-plan.ts";
export const overview=Router();
overview.get("/", async (req, res) => {
  const terms = await visibleSemesters(pool, req.user);
  const term = selectSemester(terms, req.query.semester);
  const termInfo = term
    ? { name: term.name, starts_on: term.starts_on, ends_on: term.ends_on }
    : null;
  if (req.user.role !== "ADMIN") return res.json({ data: { term: termInfo } });
  const [[counts]] = await pool.query(
    "SELECT (SELECT COUNT(*) FROM departments WHERE active=1) AS departments,(SELECT COUNT(*) FROM programs WHERE active=1) AS programs,(SELECT COUNT(*) FROM courses WHERE active=1) AS courses",
  );
  const [activity] = await pool.query(
    "SELECT a.id,a.action,a.resource,a.record_id,a.created_at,u.name FROM audit_logs a JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 8",
  );
  res.json({ data: { term: termInfo, counts, activity } });
});
