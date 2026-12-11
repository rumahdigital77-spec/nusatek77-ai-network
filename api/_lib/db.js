const { neon } = require("@neondatabase/serverless");

let client;
function getDb() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL;
  if (!url) throw new Error("NEON_DATABASE_URL_NOT_CONFIGURED");
  if (!client) client = neon(url);
  return client;
}
async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS n77_tasks (
    id BIGSERIAL PRIMARY KEY,
    task_id TEXT UNIQUE NOT NULL,
    instruction TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    result TEXT,
    error TEXT,
    model TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS n77_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    outcome TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS n77_system_state (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
}
function json(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.send(JSON.stringify(body));
}
function ownerAuthorized(req) {
  const token = process.env.NUSATEK_OWNER_TOKEN;
  if (!token) return { ok: false, reason: "OWNER_LOGIN_NOT_CONFIGURED", status: 503 };
  const header = req.headers.authorization || "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!supplied || supplied.length !== token.length) return { ok: false, reason: "UNAUTHORIZED", status: 401 };
  const crypto = require("crypto");
  const a = Buffer.from(supplied);
  const b = Buffer.from(token);
  return crypto.timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: "UNAUTHORIZED", status: 401 };
}
module.exports = { getDb, ensureSchema, json, ownerAuthorized };
