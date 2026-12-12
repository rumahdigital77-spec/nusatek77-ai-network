import { neon } from "@neondatabase/serverless";
import { isOwnerWhatsAppNumber, verifyMetaSignature, sendWhatsAppText } from "../lib/whatsapp.js";

function json(res, status, body) { return res.status(status).json(body); }
function extractMessages(payload) {
  const out = [];
  for (const entry of payload?.entry || []) for (const change of entry?.changes || []) {
    const value = change?.value || {};
    for (const message of value.messages || []) {
      if (message?.type === "text" && message?.text?.body) out.push({ id: String(message.id || ""), from: String(message.from || ""), text: String(message.text.body).trim().slice(0, 4000), timestamp: message.timestamp || null });
    }
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") {
    const q = req.query || {};
    if (q["hub.mode"] === "subscribe" && process.env.WHATSAPP_VERIFY_TOKEN && q["hub.verify_token"] === process.env.WHATSAPP_VERIFY_TOKEN) return res.status(200).send(String(q["hub.challenge"] || ""));
    return json(res, 403, { error: "Webhook verification failed" });
  }
  if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return json(res, 405, { error: "Method not allowed" }); }
  const raw = req.rawBody || req.bodyRaw || (typeof req.body === "string" ? req.body : "");
  if (!raw || !verifyMetaSignature(raw, req.headers["x-hub-signature-256"])) return json(res, 401, { error: "Invalid Meta webhook signature" });
  let payload;
  try { payload = typeof req.body === "object" && req.body ? req.body : JSON.parse(raw); }
  catch { return json(res, 400, { error: "Invalid JSON" }); }
  if (!process.env.DATABASE_URL) return json(res, 503, { error: "Neon is not configured" });
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS whatsapp_inbound_queue (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      wa_message_id text UNIQUE NOT NULL,
      sender_number text NOT NULL,
      message_text text NOT NULL,
      status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed','rejected')),
      director_run_id bigint,
      result_text text,
      error_text text,
      received_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`;
    const messages = extractMessages(payload);
    for (const item of messages) {
      if (!item.id || !item.from || !item.text) continue;
      if (!isOwnerWhatsAppNumber(item.from)) {
        await sql`INSERT INTO whatsapp_inbound_queue(wa_message_id,sender_number,message_text,status,error_text) VALUES (${item.id},${item.from},${item.text},'rejected','Nomor bukan Owner') ON CONFLICT (wa_message_id) DO NOTHING`;
        continue;
      }
      const inserted = await sql`INSERT INTO whatsapp_inbound_queue(wa_message_id,sender_number,message_text,status) VALUES (${item.id},${item.from},${item.text},'queued') ON CONFLICT (wa_message_id) DO NOTHING RETURNING id`;
      if (inserted.length) {
        await sendWhatsAppText(item.from, "NUSATEK 77 menerima instruksi Anda. AI Director akan membagi pekerjaan kepada agen yang relevan. Saya akan mengirim hasil setelah proses selesai. Ketik STATUS untuk memeriksa antrean.").catch(e => console.warn("WhatsApp acknowledgement failed", e.message));
      }
    }
    return res.status(200).send("EVENT_RECEIVED");
  } catch (error) {
    console.error("WhatsApp webhook error", String(error?.message || error).slice(0, 220));
    return json(res, 500, { error: "Webhook could not store inbound message" });
  }
}
