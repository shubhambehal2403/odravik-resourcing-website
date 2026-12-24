import { clearSession, json, makeSession, originError, rateLimit, safeEqual } from "../../_shared/auth.js";

export async function onRequestPost({ request, env }) {
  const originProblem = originError(request);
  if (originProblem) return originProblem;
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET || !env.DB) {
    return json({ error: "Admin access is not configured." }, 503);
  }

  const withinLimit = await rateLimit(request, env, "admin-login", 8, 15 * 60);
  if (!withinLimit) return json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid sign-in request." }, 400); }
  const password = String(body.password || "");
  if (!safeEqual(password, env.ADMIN_PASSWORD)) {
    return json({ error: "The password is incorrect." }, 401);
  }

  return json({ success: true }, 200, { "Set-Cookie": await makeSession(env.SESSION_SECRET) });
}

export async function onRequest({ request }) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
  return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
}
