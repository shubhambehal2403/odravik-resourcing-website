import { hasAdminSession, json } from "./_shared/auth.js";

export async function onRequest(context) {
  const { request, env } = context;
  const path = new URL(request.url).pathname;

  if (path.startsWith("/api/admin/")) {
    if (path === "/api/admin/login" || path === "/api/admin/logout") return context.next();
    if (!(await hasAdminSession(request, env.SESSION_SECRET))) {
      return json({ error: "Your admin session has expired. Please sign in again." }, 401);
    }
  }

  if (path === "/admin" || path.startsWith("/admin/")) {
    if (!(await hasAdminSession(request, env.SESSION_SECRET))) {
      return Response.redirect(new URL("/admin-login.html", request.url), 302);
    }
  }

  return context.next();
}
