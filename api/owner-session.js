import { timingSafeEqual } from "node:crypto";
import { createOwnerSession, ownerCookieHeader, OWNER_COOKIE, sameOrigin, verifyOwnerSession } from "./_lib/owner-auth.js";

function bodyOf(req) {
  if (!req.body) return {};
  return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
}
function equalSecret(expected, supplied) {
  const a = Buffer.from(String(expected || ""));
  const b = Buffer.from(String(supplied || ""));
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "GET") {
    const ok = verifyOwnerSession(req);
    return res.status(200).json({ authenticated: ok });
  }
  if (req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!sameOrigin(req)) return res.status(403).json({ error: "Permintaan lintas situs ditolak." });
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", ownerCookieHeader("", 0));
    return res.status(200).json({ authenticated: false, message: "Sesi Owner telah diakhiri." });
  }
  const expected = process.env.NUSATEK_OWNER_TOKEN || "";
  const supplied = String(bodyOf(req).token || "").trim();
  if (!expected || !equalSecret(expected, supplied)) {
    return res.status(401).json({ error: "Token Owner tidak valid." });
  }
  const session = createOwnerSession(expected);
  res.setHeader("Set-Cookie", ownerCookieHeader(session.value, session.maxAge));
  return res.status(200).json({ authenticated: true, expiresInDays: 30, message: "Login berhasil. Sesi Owner berlaku 30 hari pada perangkat/browser ini." });
}
