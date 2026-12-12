import { neon } from "@neondatabase/serverless";
import { authorized, sameOrigin } from "../lib/owner-auth.js";
import { sendWhatsAppMessage, sendWhatsAppMessages, whatsappStatus } from "../lib/whatsapp.js";

function json(res, status, data) { return res.status(status).json(data); }
function bodyOf(req) { return typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {}); }
function numberHint() {
  const value = String(process.env.WHATSAPP_OWNER_NUMBER || "");
  return value.length > 4 ? "••••" + value.slice(-4) : "";
}
async function buildReport(sql) {
  const [agents] = await sql`SELECT COUNT(*)::int AS total, COUNT(*) FILTER(WHERE enabled)::int AS enabled FROM agent_registry`;
  const agentActivity = await sql`SELECT a.name, s.status, s.updated_at FROM agent_registry a LEFT JOIN LATERAL (SELECT status, updated_at FROM director_run_steps WHERE agent_slug=a.slug ORDER BY updated_at DESC, id DESC LIMIT 1) s ON true ORDER BY a.ordinal`;
  const recentRuns = await sql`SELECT id,status,report,error,updated_at FROM director_runs WHERE updated_at >= now()-interval '24 hours' ORDER BY updated_at DESC LIMIT 5`;
  const runs = await sql`SELECT status, COUNT(*)::int AS total FROM director_runs WHERE created_at >= now()-interval '24 hours' GROUP BY status`;
  const steps = await sql`SELECT status, COUNT(*)::int AS total FROM director_run_steps WHERE created_at >= now()-interval '24 hours' GROUP BY status`;
  const tasks = await sql`SELECT status, COUNT(*)::int AS total FROM agent_tasks WHERE created_at >= now()-interval '24 hours' GROUP BY status`;
  const audit = await sql`SELECT actor, action, detail, created_at FROM agent_audit_events WHERE created_at >= now()-interval '24 hours' ORDER BY created_at DESC LIMIT 30`;
  const skills = await sql`SELECT COUNT(*)::int AS total, COUNT(*) FILTER(WHERE test_status='passed')::int AS tested, COUNT(*) FILTER(WHERE approval_status LIKE 'approved%')::int AS approved, COUNT(*) FILTER(WHERE application_status LIKE 'applied%')::int AS applied FROM agent_skill_reports WHERE report_date=(SELECT MAX(report_date) FROM agent_skill_reports)`;
  const count = (rows, key) => (rows.find(x => x.status === key)?.total || 0);
  const lines = [
    "NUSATEK 77 · LAPORAN AKTIVITAS 24 JAM",
    "Waktu: " + new Date().toLocaleString("id-ID", { timeZone: "Asia/Makassar" }),
    "AGEN: " + (agents?.total || 0) + " terdaftar · " + (agents?.enabled || 0) + " aktif di registry",
    "AI DIRECTOR: " + count(runs, "completed") + " selesai · " + count(runs, "failed") + " gagal · " + count(runs, "running") + " berjalan",
    "LANGKAH AGEN: " + count(steps, "completed") + " selesai · " + count(steps, "failed") + " gagal · " + count(steps, "queued") + " antre",
    "TUGAS MANUAL: " + count(tasks, "completed") + " selesai · " + count(tasks, "queued") + " antre",
    "SKILL: " + (skills?.total || 0) + " artefak · " + (skills?.tested || 0) + " lulus uji operasional · " + (skills?.approved || 0) + " disetujui · " + (skills?.applied || 0) + " diterapkan",
    "STATUS SELURUH AGEN:"
  ];
  for (const agent of agentActivity) {
    const when = agent.updated_at ? new Date(agent.updated_at).toLocaleString("id-ID", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit" }) : "belum ada aktivitas";
    lines.push("• " + agent.name + ": " + (agent.status || "belum diuji") + " · " + when);
  }
  lines.push("RINGKASAN HASIL AI DIRECTOR:");
  for (const run of recentRuns) lines.push("• Run #" + run.id + " · " + run.status + " — " + String(run.report || run.error || "Belum ada laporan akhir").slice(0, 220));
  lines.push("AKTIVITAS TERAKHIR:");
  for (const item of audit.slice(0, 30)) {
    const when = new Date(item.created_at).toLocaleTimeString("id-ID", { timeZone: "Asia/Makassar", hour: "2-digit", minute: "2-digit" });
    lines.push("• " + when + " · " + item.actor + " · " + item.action + " — " + String(item.detail || "").slice(0, 100));
  }
  if (!audit.length) lines.push("• Belum ada aktivitas audit dalam 24 jam terakhir.");
  lines.push("Catatan: ringkasan berdasarkan catatan yang benar-benar tersimpan di Neon.");
  return lines.join("\n");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const cron = req.method === "GET" && req.query?.cron === "1";
  if (cron) {
    const secret = process.env.CRON_SECRET || "";
    if (!secret || req.headers.authorization !== "Bearer " + secret) return json(res, 401, { error: "Cron authorization required" });
  } else {
    if (!authorized(req)) return json(res, 401, { error: "Owner authorization required" });
    if (req.method === "POST" && !sameOrigin(req)) return json(res, 403, { error: "Permintaan harus berasal dari situs NUSATEK." });
  }
  if (!cron && req.method === "POST" && process.env.VERCEL_ENV !== "production") return json(res, 409, { error: "Pengiriman otomatis hanya diaktifkan di Production. Gunakan Bagikan laporan gratis untuk Preview." });
  if (req.method !== "GET" && req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return json(res, 405, { error: "Method not allowed" }); }
  if (!process.env.DATABASE_URL) return json(res, 503, { error: "Neon DATABASE_URL is not configured" });
  try {
    const sql = neon(process.env.DATABASE_URL);
    if (process.env.VERCEL_ENV === "production") {
    await sql`CREATE TABLE IF NOT EXISTS whatsapp_delivery_log (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      delivery_type text NOT NULL,
      status text NOT NULL,
      message_id text,
      detail text NOT NULL DEFAULT '',
      created_at timestamptz NOT NULL DEFAULT now()
    )`;
    }
    if (req.method === "GET" && !cron) {
      const [last] = process.env.VERCEL_ENV === "production" ? await sql`SELECT delivery_type,status,detail,created_at FROM whatsapp_delivery_log ORDER BY created_at DESC LIMIT 1` : [null];
      const report = await buildReport(sql);
      return json(res, 200, { ok: true, configured: whatsappStatus().configured, checks: whatsappStatus(), recipientHint: numberHint(), lastDelivery: last || null, report });
    }
    const body = cron ? { action: "send-report" } : bodyOf(req);
    const message = body.action === "send-test"
      ? "NUSATEK 77: tes koneksi WhatsApp Owner berhasil. Notifikasi sistem siap setelah template Meta disetujui."
      : await buildReport(sql);
    if (!["send-test", "send-report"].includes(body.action)) return json(res, 400, { error: "Action harus send-test atau send-report." });
    try {
      const result = body.action === "send-test" ? await sendWhatsAppMessage(message) : await sendWhatsAppMessages(message);
      await sql`INSERT INTO whatsapp_delivery_log(delivery_type,status,message_id,detail) VALUES (${body.action},'accepted',${result.messageId},'Meta WhatsApp API menerima pesan')`;
      return json(res, 200, { ok: true, message: body.action === "send-test" ? "Tes WhatsApp diterima API." : "Laporan WhatsApp diterima API.", messageId: result.messageId });
    } catch (error) {
      await sql`INSERT INTO whatsapp_delivery_log(delivery_type,status,detail) VALUES (${body.action},'failed',${String(error?.message || "send failed").slice(0,500)})`;
      return json(res, 502, { error: String(error?.message || "WhatsApp send failed").slice(0,300) });
    }
  } catch (error) {
    console.error("[NUSATEK WhatsApp Report]", String(error?.message || error).slice(0, 250));
    return json(res, 500, { error: "Gagal memproses laporan WhatsApp. Periksa log server." });
  }
}
