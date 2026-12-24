import { json } from "../../_shared/auth.js";

export async function onRequestGet({ request, env }) {
  if (!env.DB || !env.CANDIDATE_CVS) return json({ error: "CV storage is not configured." }, 503);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return json({ error: "Candidate ID is required." }, 400);

  const candidate = await env.DB.prepare(
    "SELECT cv_key, cv_original_name FROM candidates WHERE id = ?"
  ).bind(id).first();
  if (!candidate) return json({ error: "Candidate not found." }, 404);

  const object = await env.CANDIDATE_CVS.get(candidate.cv_key);
  if (!object) return json({ error: "CV file not found." }, 404);

  const filename = String(candidate.cv_original_name || "candidate-cv.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
  return new Response(object.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
