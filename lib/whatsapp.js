const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || "v22.0";

export function whatsappStatus() {
  return {
    configured: !!(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_OWNER_NUMBER && process.env.WHATSAPP_TEMPLATE_NAME),
    accessToken: !!process.env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: !!process.env.WHATSAPP_PHONE_NUMBER_ID,
    recipient: !!process.env.WHATSAPP_OWNER_NUMBER,
    template: !!process.env.WHATSAPP_TEMPLATE_NAME
  };
}

export async function sendWhatsAppMessage(message) {
  const status = whatsappStatus();
  if (!status.configured) throw new Error("WhatsApp belum dikonfigurasi lengkap. Isi WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_OWNER_NUMBER, dan WHATSAPP_TEMPLATE_NAME di Vercel.");
  const text = String(message || "").trim().slice(0, 1024);
  if (!text) throw new Error("Isi pesan WhatsApp kosong.");
  const response = await fetch("https://graph.facebook.com/" + GRAPH_VERSION + "/" + process.env.WHATSAPP_PHONE_NUMBER_ID + "/messages", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.WHATSAPP_ACCESS_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: process.env.WHATSAPP_OWNER_NUMBER,
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE_NAME,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANGUAGE || "id" },
        components: [{ type: "body", parameters: [{ type: "text", text }] }]
      }
    }),
    signal: AbortSignal.timeout(8000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error("WhatsApp API HTTP " + response.status + ": " + String(data?.error?.message || "pengiriman gagal").slice(0, 220));
  return { messageId: data?.messages?.[0]?.id || null, status: "accepted" };
}

export async function sendWhatsAppMessages(message) {
  const lines = String(message || "").split("\n");
  const chunks = []; let current = "";
  for (const line of lines) {
    const next = current ? current + "\n" + line : line;
    if (next.length > 900 && current) { chunks.push(current); current = line; } else current = next;
  }
  if (current) chunks.push(current);
  const results = [];
  for (let i = 0; i < chunks.length; i++) {
    const suffix = chunks.length > 1 ? "\n(" + (i + 1) + "/" + chunks.length + ")" : "";
    results.push(await sendWhatsAppMessage(chunks[i] + suffix));
  }
  return { status: "accepted", messages: results };
}

export async function notifyWhatsApp(message) {
  if (process.env.VERCEL_ENV !== "production") return { skipped: true, reason: "Preview is notification-suppressed" };
  if (!whatsappStatus().configured) return { skipped: true, reason: "WhatsApp not configured" };
  try { return await sendWhatsAppMessage(message); }
  catch (error) {
    console.warn("[NUSATEK WhatsApp] Notification failed:", String(error?.message || error).slice(0, 240));
    return { skipped: true, reason: String(error?.message || "delivery failed").slice(0, 240) };
  }
}
