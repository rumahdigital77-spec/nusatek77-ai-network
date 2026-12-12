import { createHmac, timingSafeEqual } from "node:crypto";

const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || "v22.0";
const graphUrl = () => "https://graph.facebook.com/" + GRAPH_VERSION + "/" + process.env.WHATSAPP_PHONE_NUMBER_ID + "/messages";
const ownerNumber = () => String(process.env.WHATSAPP_OWNER_NUMBER || "").replace(/\D/g, "");

export function whatsappStatus() {
  return {
    configured: !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && ownerNumber() && process.env.WHATSAPP_TEMPLATE_NAME),
    gatewayConfigured: !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && ownerNumber() && process.env.WHATSAPP_VERIFY_TOKEN && process.env.META_APP_SECRET),
    accessToken: !!process.env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: !!process.env.WHATSAPP_PHONE_NUMBER_ID,
    recipient: !!ownerNumber(),
    verifyToken: !!process.env.WHATSAPP_VERIFY_TOKEN,
    appSecret: !!process.env.META_APP_SECRET
  };
}

export function normalizeWhatsAppNumber(value) { return String(value || "").replace(/\D/g, ""); }
export function isOwnerWhatsAppNumber(value) {
  const expected = ownerNumber();
  const supplied = normalizeWhatsAppNumber(value);
  return !!expected && !!supplied && supplied === expected;
}

export function verifyMetaSignature(rawBody, signature) {
  const secret = process.env.META_APP_SECRET || "";
  if (!secret || !rawBody || !signature || !String(signature).startsWith("sha256=")) return false;
  const expected = Buffer.from("sha256=" + createHmac("sha256", secret).update(rawBody).digest("hex"));
  const actual = Buffer.from(String(signature));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

async function graphSend(payload) {
  if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) throw new Error("WhatsApp Cloud API belum dikonfigurasi.");
  const response = await fetch(graphUrl(), {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.WHATSAPP_ACCESS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
    signal: AbortSignal.timeout(10000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("WhatsApp API HTTP " + response.status + ": " + String(data?.error?.message || "pengiriman gagal").slice(0, 180));
  return { messageId: data?.messages?.[0]?.id || null, status: "accepted" };
}

// Free-form replies are permitted in the customer-service window opened by the Owner's inbound message.
export async function sendWhatsAppText(to, message) {
  const recipient = normalizeWhatsAppNumber(to);
  const text = String(message || "").trim().slice(0, 4000);
  if (!recipient || !text) throw new Error("Nomor tujuan atau isi pesan WhatsApp kosong.");
  return graphSend({ recipient_type: "individual", to: recipient, type: "text", text: { preview_url: false, body: text } });
}

export async function sendWhatsAppMessage(message) {
  const status = whatsappStatus();
  if (!status.configured) throw new Error("Pengiriman template WhatsApp belum dikonfigurasi lengkap. Isi WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_OWNER_NUMBER, dan WHATSAPP_TEMPLATE_NAME di Vercel.");
  const text = String(message || "").trim().slice(0, 1024);
  if (!text) throw new Error("Isi pesan WhatsApp kosong.");
  return graphSend({ recipient_type: "individual", to: ownerNumber(), type: "template", template: { name: process.env.WHATSAPP_TEMPLATE_NAME, language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "id" }, components: [{ type: "body", parameters: [{ type: "text", text }] }] } });
}

export async function sendWhatsAppMessages(message) {
  const lines = String(message || "").split("\n");
  const chunks = []; let current = "";
  for (const line of lines) { const next = current ? current + "\n" + line : line; if (next.length > 3500 && current) { chunks.push(current); current = line; } else current = next; }
  if (current) chunks.push(current);
  const results = [];
  for (const chunk of chunks) results.push(await sendWhatsAppText(ownerNumber(), chunk));
  return { status: "accepted", messages: results };
}

export async function notifyWhatsApp(message) {
  if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID || !ownerNumber()) return { skipped: true, reason: "WhatsApp not configured" };
  try { return await sendWhatsAppText(ownerNumber(), message); }
  catch (error) { console.warn("[NUSATEK WhatsApp] Notification failed:", String(error?.message || error).slice(0, 220)); return { skipped: true, reason: String(error?.message || "delivery failed").slice(0, 220) }; }
}
