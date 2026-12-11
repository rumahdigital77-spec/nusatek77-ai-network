import { createHmac, timingSafeEqual } from "node:crypto";

export const OWNER_COOKIE = "__Host-nusatek_owner";
const SESSION_SECONDS = 30 * 24 * 60 * 60;

function cookieValue(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return "";
}
function signature(payload, secret) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}
export function createOwnerSession(secret) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const payload = String(expires);
  return { value: payload + "." + signature(payload, secret), maxAge: SESSION_SECONDS };
}
export function verifyOwnerSession(req) {
  const secret = process.env.NUSATEK_OWNER_TOKEN || "";
  if (!secret) return false;
  const value = cookieValue(req, OWNER_COOKIE);
  const split = value.lastIndexOf(".");
  if (split < 1) return false;
  const payload = value.slice(0, split);
  const supplied = value.slice(split + 1);
  const expires = Number(payload);
  if (!Number.isSafeInteger(expires) || expires <= Math.floor(Date.now() / 1000)) return false;
  return safeEqual(signature(payload, secret), supplied);
}
export function authorized(req) {
  const secret = process.env.NUSATEK_OWNER_TOKEN || "";
  if (!secret) return false;
  const auth = req.headers.authorization || "";
  const supplied = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (supplied && safeEqual(secret, supplied)) return true;
  return verifyOwnerSession(req);
}
export function sameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;
  try { return new URL(origin).host.toLowerCase() === String(host).toLowerCase(); }
  catch { return false; }
}
export function ownerCookieHeader(value, maxAge) {
  return OWNER_COOKIE + "=" + value + "; Max-Age=" + maxAge + "; Path=/; HttpOnly; Secure; SameSite=Lax";
}
