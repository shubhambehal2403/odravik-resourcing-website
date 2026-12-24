import { json, originError } from "../../_shared/auth.js";

const STATUSES = ["New", "Shortlisted", "Contacted", "Not Suitable", "Hired"];

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: "Candidate database is not configured." }, 503);
  const result = await env.DB.prepare(
    `SELECT id, name, email, phone, location, experience, current_role, preferred_role,
      industry, linkedin_url, summary, cv_original_name, status, created_at
     FROM candidates ORDER BY created_at DESC LIMIT 250`
  ).all();
  return json({ candidates: result.results || [] });
}

export async function onRequestPatch({ request, env }) {
  const originProblem = originError(request);
  if (originProblem) return originProblem;
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const id = String(body.id || "");
  const status = String(body.status || "");
  if (!id || !STATUSES.includes(status)) return json({ error: "Choose a valid candidate status." }, 400);
  const result = await env.DB.prepare(
    "UPDATE candidates SET status = ?, updated_at = ? WHERE id = ?"
  ).bind(status, new Date().toISOString(), id).run();
  if (!result.meta?.changes) return json({ error: "Candidate not found." }, 404);
  return json({ success: true });
}

export async function onRequestDelete({ request, env }) {
  const originProblem = originError(request);
  if (originProblem) return originProblem;
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const id = String(body.id || "");
  if (!id) return json({ error: "Candidate ID is required." }, 400);

  const candidate = await env.DB.prepare("SELECT cv_key FROM candidates WHERE id = ?").bind(id).first();
  if (!candidate) return json({ error: "Candidate not found." }, 404);
  await env.CANDIDATE_CVS.delete(candidate.cv_key);
  await env.DB.prepare("DELETE FROM candidates WHERE id = ?").bind(id).run();
  return json({ success: true });
}

export async function onRequest({ request }) {
  if (request.method === "GET") return onRequestGet({ env: request.env });
  return json({ error: "Method not allowed." }, 405, { Allow: "GET, PATCH, DELETE" });
}
