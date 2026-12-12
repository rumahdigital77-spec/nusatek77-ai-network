import { neon } from "@neondatabase/serverless";
import { sendWhatsAppText } from "../lib/whatsapp.js";

function json(res, status, body) { return res.status(status).json(body); }
function appOrigin(req) { return process.env.APP_BASE_URL || (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "https://nusatek77.vercel.app"); }
async function directorRequest(req, action, extra = {}) {
  const secret = process.env.NUSATEK_OWNER_TOKEN;
  if (!secret) throw new Error("NUSATEK_OWNER_TOKEN belum dikonfigurasi.");
  const response = await fetch(appOrigin(req) + "/api/director", { method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }), signal: AbortSignal.timeout(28000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(String(data?.error || "AI Director request failed").slice(0, 300));
  return data;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return json(res, 405, { error: "Method not allowed" }); }
  if (!process.env.CRON_SECRET || req.headers.authorization !== "Bearer " + process.env.CRON_SECRET) return json(res, 401, { error: "Cron authorization required" });
  if (!process.env.DATABASE_URL) return json(res, 503, { error: "Neon is not configured" });
  const sql = neon(process.env.DATABASE_URL);
  try {
    await sql`CREATE TABLE IF NOT EXISTS whatsapp_inbound_queue (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, wa_message_id text UNIQUE NOT NULL, sender_number text NOT NULL,
      message_text text NOT NULL, status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed','rejected')),
      director_run_id bigint, result_text text, error_text text, received_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    const [job] = await sql`SELECT * FROM whatsapp_inbound_queue WHERE status IN ('queued','running') ORDER BY received_at ASC FOR UPDATE SKIP LOCKED LIMIT 1`;
    if (!job) return json(res, 200, { ok: true, processed: false, message: "No WhatsApp work queued" });
    await sql`UPDATE whatsapp_inbound_queue SET status='running',updated_at=now() WHERE id=${job.id}`;
    try {
      const normalized = job.message_text.trim();
      if (/^(status|antrean|queue)$/i.test(normalized)) {
        const rows = await sql`SELECT status,COUNT(*)::int AS total FROM whatsapp_inbound_queue WHERE status IN ('queued','running') GROUP BY status`;
        const summary = rows.map(x => x.total + " " + x.status).join(", ") || "tidak ada pekerjaan aktif";
        await sendWhatsAppText(job.sender_number, "NUSATEK 77 · Status WhatsApp Gateway\n" + summary);
        await sql`UPDATE whatsapp_inbound_queue SET status='completed',result_text='Status antrean dikirim',updated_at=now() WHERE id=${job.id}`;
        return json(res, 200, { ok: true, processed: true, type: "status" });
      }
      if (!job.director_run_id) {
        const run = await directorRequest(req, "execute", { instruction: "Instruksi Owner melalui WhatsApp (nomor terverifikasi):\n" + normalized + "\n\nBalas dalam Bahasa Indonesia. Jangan melakukan tindakan eksternal atau perubahan produksi tanpa persetujuan Owner." });
        await sql`UPDATE whatsapp_inbound_queue SET director_run_id=${String(run.id)},updated_at=now() WHERE id=${job.id}`;
        return json(res, 200, { ok: true, processed: true, stage: "run-created", runId: run.id });
      }
      const run = await directorRequest(req, "process", { runId: job.director_run_id });
      if (["completed","failed","cancelled","stopped"].includes(run.status)) {
        const report = run.status === "completed" ? String(run.report || "Proses selesai tanpa laporan.") : "Pekerjaan AI Director berakhir dengan status: " + run.status + "\n" + String(run.error || "Tidak ada rincian error.");
        const finalText = ("NUSATEK 77 · HASIL AI DIRECTOR\nRun #" + run.id + " · " + run.status + "\n\n" + report).slice(0, 3900);
        await sendWhatsAppText(job.sender_number, finalText);
        await sql`UPDATE whatsapp_inbound_queue SET status=${run.status === "completed" ? "completed" : "failed"},result_text=${report.slice(0,12000)},error_text=${run.error || null},updated_at=now() WHERE id=${job.id}`;
        return json(res, 200, { ok: true, processed: true, stage: "finished", runId: run.id, status: run.status });
      }
      return json(res, 200, { ok: true, processed: true, stage: "working", runId: run.id, status: run.status });
    } catch (error) {
      const detail = String(error?.message || "worker failed").slice(0, 500);
      await sql`UPDATE whatsapp_inbound_queue SET status='failed',error_text=${detail},updated_at=now() WHERE id=${job.id}`;
      await sendWhatsAppText(job.sender_number, "NUSATEK 77 belum dapat menyelesaikan instruksi.\n" + detail).catch(() => {});
      return json(res, 502, { ok: false, error: detail });
    }
  } catch (error) {
    console.error("WhatsApp worker error", String(error?.message || error).slice(0, 220));
    return json(res, 500, { error: "WhatsApp worker failed" });
  }
}
