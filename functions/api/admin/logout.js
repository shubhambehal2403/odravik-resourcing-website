import { clearSession, json, originError } from "../../_shared/auth.js";

export async function onRequestPost({ request }) {
  const originProblem = originError(request);
  if (originProblem) return originProblem;
  return json({ success: true }, 200, { "Set-Cookie": clearSession() });
}

export async function onRequest({ request }) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
  return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
}
