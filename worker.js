const COOKIE_NAME = "odravik_admin";
const SESSION_SECONDS = 8 * 60 * 60;
const MAX_CV_BYTES = 5 * 1024 * 1024;
const CANDIDATE_STATUSES = ["New", "Shortlisted", "Contacted", "Not Suitable", "Hired"];

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers
    }
  });
}

function base64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function hmac(value, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

function safeEqual(left, right) {
  const a = new TextEncoder().encode(String(left));
  const b = new TextEncoder().encode(String(right));
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a[index] ^ b[index];
  return difference === 0;
}

async function makeSession(secret) {
  const payload = base64Url(new TextEncoder().encode(JSON.stringify({
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS
  })));
  const signature = base64Url(await hmac(payload, secret));
  return `${COOKIE_NAME}=${payload}.${signature}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`;
}

function clearSession() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

async function hasAdminSession(request, secret) {
  if (!secret) return false;
  const cookies = request.headers.get("Cookie") || "";
  const item = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(COOKIE_NAME + "="));
  if (!item) return false;
  const token = item.slice(COOKIE_NAME.length + 1);
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  try {
    const expected = base64Url(await hmac(payload, secret));
    if (!safeEqual(signature, expected)) return false;
    const session = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    return Number.isInteger(session.exp) && session.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function originError(request) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) {
    return json({ error: "Request origin is not allowed." }, 403);
  }
  return null;
}

async function rateLimit(request, env, action, max, windowSeconds) {
  const address = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(address + ":" + (env.SESSION_SECRET || "odravik-rate-limit"))
  );
  const ipHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
  const result = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM rate_limits WHERE ip_hash = ? AND action = ? AND created_at >= ?"
  ).bind(ipHash, action, since).first();
  if ((result?.total || 0) >= max) return false;
  await env.DB.prepare(
    "INSERT INTO rate_limits (ip_hash, action, created_at) VALUES (?, ?, ?)"
  ).bind(ipHash, action, new Date().toISOString()).run();
  // Keep the rate-limit table compact; hashes are retained only for one day.
  await env.DB.prepare(
    "DELETE FROM rate_limits WHERE created_at < ?"
  ).bind(new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()).run();
  return true;
}

function textValue(form, key, max = 200) {
  return String(form.get(key) || "").trim().slice(0, max);
}

async function submitCandidate(request, env) {
  if (!env.DB || !env.CANDIDATE_CVS) {
    return json({ error: "Candidate registration is not configured yet. Please try again later." }, 503);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "The submitted form could not be read." }, 400);
  }

  // Honeypot field for basic bot filtering.
  if (textValue(form, "website", 200)) return json({ success: true });

  const candidate = {
    name: textValue(form, "name", 120),
    email: textValue(form, "email", 160).toLowerCase(),
    phone: textValue(form, "phone", 30),
    location: textValue(form, "location", 120),
    experience: textValue(form, "experience", 40),
    currentRole: textValue(form, "current_role", 120),
    preferredRole: textValue(form, "preferred_role", 180),
    industry: textValue(form, "industry", 100),
    linkedin: textValue(form, "linkedin", 300),
    portfolio: textValue(form, "portfolio_url", 300),
    summary: textValue(form, "summary", 1500)
  };
  const consent = form.get("consent") === "on";
  const cv = form.get("cv");

  if (!candidate.name || !candidate.email || !candidate.phone || !candidate.location ||
      !candidate.experience || !candidate.preferredRole || !candidate.industry || !consent) {
    return json({ error: "Please complete all required fields and confirm consent." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate.email)) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (candidate.linkedin && !/^https:\/\//i.test(candidate.linkedin)) {
    return json({ error: "LinkedIn profile must use an https:// link." }, 400);
  }
  if (candidate.portfolio && !/^https:\/\//i.test(candidate.portfolio)) {
    return json({ error: "Portfolio link must use an https:// link." }, 400);
  }
  if (!cv || typeof cv.arrayBuffer !== "function" || !cv.size) {
    return json({ error: "Please attach your CV as a PDF." }, 400);
  }
  if (cv.size > MAX_CV_BYTES) return json({ error: "Your CV must be 5 MB or smaller." }, 400);
  if (!String(cv.name || "").toLowerCase().endsWith(".pdf") || (cv.type && cv.type !== "application/pdf")) {
    return json({ error: "Only PDF CV files are accepted." }, 400);
  }

  const allowedIndustries = [
    "Market Research, Insights & Research Operations",
    "IT & Technology",
    "BPO & Customer Experience",
    "Sales & Business Development",
    "Professional & Corporate Services",
    "E-commerce & Retail",
    "Open to relevant opportunities"
  ];
  if (!allowedIndustries.includes(candidate.industry)) {
    return json({ error: "Please select one of the listed industries." }, 400);
  }

  const withinLimit = await rateLimit(request, env, "candidate-submit", 5, 60 * 60);
  if (!withinLimit) {
    return json({ error: "You have reached the submission limit. Please try again later." }, 429);
  }

  const bytes = await cv.arrayBuffer();
  const signature = new TextDecoder().decode(new Uint8Array(bytes.slice(0, 5)));
  if (!signature.startsWith("%PDF-")) return json({ error: "The uploaded file does not appear to be a valid PDF." }, 400);

  const id = crypto.randomUUID();
  const fileKey = `candidate-cvs/${id}.pdf`;
  const originalName = String(cv.name || "candidate-cv.pdf")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  const now = new Date().toISOString();

  try {
    await env.CANDIDATE_CVS.put(fileKey, bytes, {
      httpMetadata: { contentType: "application/pdf" },
      customMetadata: { candidateId: id }
    });

    await env.DB.prepare(
      `INSERT INTO candidates
      (id, name, email, phone, location, experience, current_role, preferred_role, industry,
       linkedin_url, portfolio_url, summary, consent, cv_key, cv_original_name, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'New', ?, ?)`
    ).bind(
      id, candidate.name, candidate.email, candidate.phone, candidate.location,
      candidate.experience, candidate.currentRole, candidate.preferredRole, candidate.industry,
      candidate.linkedin, candidate.portfolio, candidate.summary, fileKey, originalName, now, now
    ).run();
  } catch {
    await env.CANDIDATE_CVS.delete(fileKey).catch(() => {});
    return json({ error: "We could not save your profile. Please try again later." }, 500);
  }

  return json({ success: true, message: "Your profile and CV have been submitted successfully." }, 201);
}

async function adminLogin(request, env) {
  const originProblem = originError(request);
  if (originProblem) return originProblem;
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET || !env.DB) {
    return json({ error: "Admin access is not configured." }, 503);
  }
  const withinLimit = await rateLimit(request, env, "admin-login", 8, 15 * 60);
  if (!withinLimit) return json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, 429);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid sign-in request." }, 400); }
  if (!safeEqual(String(body.password || ""), env.ADMIN_PASSWORD)) {
    return json({ error: "The password is incorrect." }, 401);
  }
  return json({ success: true }, 200, { "Set-Cookie": await makeSession(env.SESSION_SECRET) });
}

async function adminCandidates(request, env) {
  const originProblem = originError(request);
  if (originProblem) return originProblem;
  if (!env.DB || !env.CANDIDATE_CVS) return json({ error: "Candidate storage is not configured." }, 503);

  if (request.method === "GET") {
    const result = await env.DB.prepare(
      `SELECT id, name, email, phone, location, experience, current_role, preferred_role,
        industry, linkedin_url, portfolio_url, summary, cv_original_name, status, created_at
       FROM candidates ORDER BY created_at DESC LIMIT 250`
    ).all();
    return json({ candidates: result.results || [] });
  }

  if (request.method === "PATCH") {
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
    const id = String(body.id || "");
    const status = String(body.status || "");
    if (!id || !CANDIDATE_STATUSES.includes(status)) {
      return json({ error: "Choose a valid candidate status." }, 400);
    }
    const result = await env.DB.prepare(
      "UPDATE candidates SET status = ?, updated_at = ? WHERE id = ?"
    ).bind(status, new Date().toISOString(), id).run();
    if (!result.meta?.changes) return json({ error: "Candidate not found." }, 404);
    return json({ success: true });
  }

  if (request.method === "DELETE") {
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

  return json({ error: "Method not allowed." }, 405, { Allow: "GET, PATCH, DELETE" });
}

async function downloadCandidateCv(request, env) {
  if (!env.DB || !env.CANDIDATE_CVS) return json({ error: "CV storage is not configured." }, 503);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return json({ error: "Candidate ID is required." }, 400);
  const candidate = await env.DB.prepare(
    "SELECT cv_key, cv_original_name FROM candidates WHERE id = ?"
  ).bind(id).first();
  if (!candidate) return json({ error: "Candidate not found." }, 404);
  const object = await env.CANDIDATE_CVS.get(candidate.cv_key);
  if (!object) return json({ error: "CV file not found." }, 404);
  const filename = String(candidate.cv_original_name || "candidate-cv.pdf")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  return new Response(object.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

async function handleApi(request, env) {
  const path = new URL(request.url).pathname;
  if (path === "/api/candidates") {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
    return submitCandidate(request, env);
  }
  if (path === "/api/admin/login") {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
    return adminLogin(request, env);
  }
  if (path === "/api/admin/logout") {
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
    const originProblem = originError(request);
    if (originProblem) return originProblem;
    return json({ success: true }, 200, { "Set-Cookie": clearSession() });
  }
  if (path.startsWith("/api/admin/")) {
    if (!(await hasAdminSession(request, env.SESSION_SECRET))) {
      return json({ error: "Your admin session has expired. Please sign in again." }, 401);
    }
    if (path === "/api/admin/candidates") return adminCandidates(request, env);
    if (path === "/api/admin/cv") {
      if (request.method !== "GET") return json({ error: "Method not allowed." }, 405, { Allow: "GET" });
      return downloadCandidateCv(request, env);
    }
  }
  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch {
        return json({ error: "The request could not be completed. Please try again later." }, 500);
      }
    }

    if (url.pathname === "/admin" || url.pathname.startsWith("/admin/")) {
      if (!(await hasAdminSession(request, env.SESSION_SECRET))) {
        return Response.redirect(new URL("/admin-login.html", request.url), 302);
      }
      if (url.pathname === "/admin" || url.pathname === "/admin/") {
        url.pathname = "/admin/index.html";
        return env.ASSETS.fetch(new Request(url.toString(), request));
      }
    }

    return env.ASSETS.fetch(request);
  }
};
