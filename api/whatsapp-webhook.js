import { createHmac, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import directorHandler from "./director.js";

export const config = { api: { bodyParser: false }, maxDuration: 60 };

function json(res, status, data) { return res.status(status).json(data); }
function safeEqual(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
}
async function rawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new Error("Payload too large");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
function signatureValid(raw, signature) {
  const secret = process.env.WHATSAPP_APP_SECRET || "";
  if (!secret || !/^sha256=[a-f0-9]{64}$/i.test(String(signature || ""))) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
  return safeEqual(expected, signature);
}
function phone(value) { return String(value || "").replace(/\D/g, ""); }
function responseCapture() {
  return {
    statusCode: 200, payload: null, headers: {},
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; }
  };
}
async function callDirector(action, extra = {}, method = "POST") {
  const token = process.env.NUSATEK_OWNER_TOKEN || "";
  if (!token) throw new Error("NUSATEK_OWNER_TOKEN belum dikonfigurasi.");
  const req = {
    method, headers: { authorization: "Bearer " + token },
    query: method === "GET" ? extra : {}, body: method === "GET" ? undefined : { action, ...extra }
  };
  const res = responseCapture();
  await directorHandler(req, res);
  if (res.statusCode >= 400) throw new Error(res.payload?.error || "AI Director gagal.");
  return res.payload;
}
async function sendText(to, message) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN || "";
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID || "";
  if (!token || !phoneId) throw new Error("WhatsApp Cloud API belum dikonfigurasi.");
  const response = await fetch("https://graph.facebook.com/" + (process.env.WHATSAPP_GRAPH_VERSION || "v22.0") + "/" + phoneId + "/messages", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp", recipient_type: "individual", to,
      type: "text", text: { preview_url: false, body: String(message || "").slice(0, 4000) }
    }),
    signal: AbortSignal.timeout(10000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("WhatsApp API HTTP " + response.status + ": " + String(data?.error?.message || "gagal mengirim balasan").slice(0, 180));
  return data?.messages?.[0]?.id || null;
}
async function ensureConversationSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS whatsapp_conversations (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    wa_number text NOT NULL UNIQUE,
    last_message_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS whatsapp_messages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    wa_number text NOT NULL,
    direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
    message text NOT NULL,
    message_id text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS whatsapp_messages_number_created_idx ON whatsapp_messages(wa_number, created_at DESC)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_messages_provider_inbound_uidx ON whatsapp_messages(message_id) WHERE direction='inbound' AND message_id IS NOT NULL`;
}
async function logMessage(sql, number, direction, message, messageId = null) {
  await sql`INSERT INTO whatsapp_conversations(wa_number,last_message_at) VALUES (${number},now())
    ON CONFLICT (wa_number) DO UPDATE SET last_message_at=now()`;
  const inserted = await sql`INSERT INTO whatsapp_messages(wa_number,direction,message,message_id)
    VALUES (${number},${direction},${String(message || "").slice(0,4000)},${messageId})
    ON CONFLICT DO NOTHING RETURNING id`;
  if (direction === "inbound" && !inserted.length) return false;
  await sql`DELETE FROM whatsapp_messages WHERE wa_number=${number} AND id NOT IN (
    SELECT id FROM whatsapp_messages WHERE wa_number=${number} ORDER BY created_at DESC,id DESC LIMIT 100
  )`;
  return true;
}
async function statusText(sql) {
  const agents = await sql`SELECT a.name, s.status FROM agent_registry a
    LEFT JOIN LATERAL (SELECT status FROM director_run_steps WHERE agent_slug=a.slug ORDER BY updated_at DESC,id DESC LIMIT 1) s ON true
    ORDER BY a.ordinal`;
  const [stop] = await sql`SELECT emergency_stop FROM system_control WHERE id=1`;
  const [active] = await sql`SELECT id,status FROM director_runs WHERE status IN ('running','planning','synthesizing') ORDER BY updated_at DESC LIMIT 1`;
  return ["NUSATEK 77 · STATUS TIM", "Emergency Stop: " + (stop?.emergency_stop ? "AKTIF" : "nonaktif"),
    "Run aktif: " + (active ? "#" + active.id + " (" + active.status + ")" : "tidak ada"),
    ...agents.map(a => "• " + a.name + ": " + (a.status || "belum diuji"))].join("\n");
}
async function handleOwnerMessage(sql, text) {
  const input = String(text || "").trim();
  const upper = input.toUpperCase();
  if (!input) return "Pesan kosong. Ketik BANTUAN untuk melihat perintah.";
  if (["BANTUAN","HELP","MENU"].includes(upper)) return [
    "NUSATEK 77 · PERINTAH WHATSAPP",
    "STATUS — status semua agen dan Emergency Stop",
    "RUN <instruksi> — kirim pekerjaan ke AI Director",
    "LANJUT <id> — jalankan satu langkah agen berikutnya",
    "HASIL <id> — lihat hasil/laporan run",
    "STOP — aktifkan Emergency Stop",
    "RESUME — nonaktifkan Emergency Stop",
    "BANTUAN — daftar perintah",
    "Catatan: RUN membuat antrean. Gunakan LANJUT <id> untuk memproses tahap berikutnya. Pekerjaan berisiko tetap memerlukan persetujuan Owner di dashboard."
  ].join("\n");
  if (upper === "STATUS") return statusText(sql);
  if (upper === "STOP") {
    await sql`UPDATE system_control SET emergency_stop=true,updated_at=now() WHERE id=1`;
    await sql`INSERT INTO agent_audit_events(actor,action,detail) VALUES ('owner-whatsapp','emergency-stop','Emergency Stop diaktifkan melalui WhatsApp Owner')`;
    return "EMERGENCY STOP AKTIF. Tugas baru ditolak dan proses berjalan akan dihentikan pada pemeriksaan berikutnya.";
  }
  if (upper === "RESUME") {
    await sql`UPDATE system_control SET emergency_stop=false,updated_at=now() WHERE id=1`;
    await sql`INSERT INTO agent_audit_events(actor,action,detail) VALUES ('owner-whatsapp','emergency-resume','Emergency Stop dinonaktifkan melalui WhatsApp Owner')`;
    return "Emergency Stop dinonaktifkan. Sistem menerima tugas baru kembali.";
  }
  const runMatch = input.match(/^RUN\s+([\s\S]+)/i);
  if (runMatch) {
    const run = await callDirector("execute", { instruction: runMatch[1].trim().slice(0,4000) });
    return "Instruksi diterima AI Director. Run #" + run.id + " berstatus " + run.status + ".\nKirim LANJUT " + run.id + " untuk memproses agen berikutnya. Pantau hasil dengan HASIL " + run.id + ".";
  }
  const nextMatch = input.match(/^LANJUT\s+(\d+)$/i);
  if (nextMatch) {
    const run = await callDirector("process", { runId: nextMatch[1] });
    const completed = (run.steps || []).filter(x => x.status === "completed").length;
    const total = (run.steps || []).length;
    if (run.status === "completed") return "Run #" + run.id + " SELESAI.\n\n" + String(run.report || "Laporan belum tersedia.").slice(0,3500);
    if (["failed","stopped","cancelled"].includes(run.status)) return "Run #" + run.id + " berstatus " + run.status + ".\n" + String(run.error || "Tidak ada rincian.").slice(0,700);
    return "Progres run #" + run.id + ": " + completed + "/" + total + " agen selesai. Status: " + run.status + ".\nKirim LANJUT " + run.id + " untuk tahap berikutnya.";
  }
  const resultMatch = input.match(/^HASIL\s+(\d+)$/i);
  if (resultMatch) {
    const run = await callDirector(null, { runId: resultMatch[1] }, "GET");
    if (run.status === "completed") return "HASIL RUN #" + run.id + "\n\n" + String(run.report || "").slice(0,3500);
    const lines = (run.steps || []).map(x => "• " + x.agent_name + ": " + x.status + (x.result ? " — " + String(x.result).slice(0,180) : ""));
    return ["RUN #" + run.id + " · " + run.status, ...lines, "Kirim LANJUT " + run.id + " untuk melanjutkan antrean."].join("\n");
  }
  return "Perintah belum dikenali. Ketik BANTUAN untuk melihat daftar perintah.";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "GET") {
    const mode = req.query?.["hub.mode"] || req.query?.["hub[mode]"];
    const token = req.query?.["hub.verify_token"] || req.query?.["hub[verify_token]"];
    const challenge = req.query?.["hub.challenge"] || req.query?.["hub[challenge]"];
    if (mode === "subscribe" && safeEqual(token, process.env.WHATSAPP_VERIFY_TOKEN || "")) return res.status(200).send(String(challenge || ""));
    return json(res, 403, { error: "Webhook verification failed" });
  }
  if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return json(res, 405, { error: "Method not allowed" }); }
  if (process.env.VERCEL_ENV !== "production") return json(res, 503, { error: "WhatsApp command webhook is disabled outside Production." });
  if (!process.env.DATABASE_URL || !process.env.WHATSAPP_OWNER_NUMBER || !process.env.NUSATEK_OWNER_TOKEN) return json(res, 503, { error: "Neon or Owner integration is not configured." });
  let raw;
  try { raw = await rawBody(req); } catch (error) { return json(res, 413, { error: error.message }); }
  if (!signatureValid(raw, req.headers["x-hub-signature-256"])) return json(res, 401, { error: "Invalid Meta webhook signature." });
  let payload;
  try { payload = JSON.parse(raw.toString("utf8")); } catch { return json(res, 400, { error: "Invalid JSON payload." }); }
  const sql = neon(process.env.DATABASE_URL);
  try {
    await ensureConversationSchema(sql);
    for (const entry of payload.entry || []) for (const change of entry.changes || []) {
      const value = change.value || {};
      for (const message of value.messages || []) {
        const sender = phone(message.from);
        if (!sender || sender !== phone(process.env.WHATSAPP_OWNER_NUMBER)) continue;
        if (message.type !== "text" || !message.text?.body) continue;
        const incoming = String(message.text.body).trim().slice(0,4000);
        const isNew = await logMessage(sql, sender, "inbound", incoming, message.id || null);
        if (!isNew) continue;
        let reply;
        try { reply = await handleOwnerMessage(sql, incoming); }
        catch (error) { reply = "Perintah gagal diproses: " + String(error?.message || "kesalahan sistem").slice(0,500); }
        const outboundId = await sendText(sender, reply);
        await logMessage(sql, sender, "outbound", reply, outboundId);
      }
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("[NUSATEK WhatsApp webhook]", String(error?.message || error).slice(0,250));
    return json(res, 500, { error: "Webhook processing failed." });
  }
}
