import { json, rateLimit } from "../_shared/auth.js";

const MAX_CV_BYTES = 5 * 1024 * 1024;

function value(form, key, max = 200) {
  return String(form.get(key) || "").trim().slice(0, max);
}

export async function onRequestPost({ request, env }) {
  if (!env.DB || !env.CANDIDATE_CVS) {
    return json({ error: "Candidate registration is not configured yet. Please try again later." }, 503);
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "The submitted form could not be read." }, 400);
  }

  // Quietly discard bots that fill the hidden honeypot field.
  if (value(form, "website", 200)) return json({ success: true });

  const name = value(form, "name", 120);
  const email = value(form, "email", 160).toLowerCase();
  const phone = value(form, "phone", 30);
  const location = value(form, "location", 120);
  const experience = value(form, "experience", 40);
  const currentRole = value(form, "current_role", 120);
  const preferredRole = value(form, "preferred_role", 180);
  const industry = value(form, "industry", 100);
  const linkedin = value(form, "linkedin", 300);
  const summary = value(form, "summary", 1500);
  const consent = form.get("consent") === "on";
  const cv = form.get("cv");

  if (!name || !email || !phone || !location || !experience || !preferredRole || !industry || !consent) {
    return json({ error: "Please complete all required fields and confirm consent." }, 400);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
  if (linkedin && !/^https:\/\//i.test(linkedin)) return json({ error: "LinkedIn profile must use an https:// link." }, 400);
  if (!cv || typeof cv.arrayBuffer !== "function" || !cv.size) return json({ error: "Please attach your CV as a PDF." }, 400);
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
  if (!allowedIndustries.includes(industry)) return json({ error: "Please select one of the listed industries." }, 400);

  const withinLimit = await rateLimit(request, env, "candidate-submit", 5, 60 * 60);
  if (!withinLimit) return json({ error: "You have reached the submission limit. Please try again later." }, 429);

  const bytes = await cv.arrayBuffer();
  const signature = new TextDecoder().decode(new Uint8Array(bytes.slice(0, 5)));
  if (!signature.startsWith("%PDF-")) return json({ error: "The uploaded file does not appear to be a valid PDF." }, 400);

  const id = crypto.randomUUID();
  const fileKey = `candidate-cvs/${id}.pdf`;
  const originalName = String(cv.name || "candidate-cv.pdf").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);

  try {
    await env.CANDIDATE_CVS.put(fileKey, bytes, {
      httpMetadata: { contentType: "application/pdf" },
      customMetadata: { candidateId: id }
    });

    await env.DB.prepare(
      `INSERT INTO candidates
      (id, name, email, phone, location, experience, current_role, preferred_role, industry,
       linkedin_url, summary, consent, cv_key, cv_original_name, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 'New', ?, ?)`
    ).bind(
      id, name, email, phone, location, experience, currentRole, preferredRole, industry,
      linkedin, summary, fileKey, originalName, new Date().toISOString(), new Date().toISOString()
    ).run();
  } catch (error) {
    await env.CANDIDATE_CVS.delete(fileKey).catch(() => {});
    return json({ error: "We could not save your profile. Please try again later." }, 500);
  }

  return json({ success: true, message: "Your profile and CV have been submitted successfully." }, 201);
}

export async function onRequest({ request }) {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
  return json({ error: "Method not allowed." }, 405, { Allow: "POST" });
}
