const crypto = require("crypto");
const { getDb, ensureSchema, json, ownerAuthorized } = require("./_lib/db");
const MAX_INSTRUCTION = 8000;
module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  const auth = ownerAuthorized(req);
  if (!auth.ok) return json(res, auth.status, { ok: false, error: auth.reason });
  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {}; }
  catch { return json(res, 400, { ok: false, error: "INVALID_JSON" }); }
  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
  if (!instruction || instruction.length > MAX_INSTRUCTION) return json(res, 400, { ok: false, error: "INSTRUCTION_REQUIRED_OR_TOO_LONG", maxLength: MAX_INSTRUCTION });
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return json(res, 503, { ok: false, error: "AI_PROVIDER_KEY_NOT_CONFIGURED", detail: "Tambahkan GROQ_API_KEY pada Vercel Production dan Preview." });
  let sql, taskId = crypto.randomUUID();
  try {
    sql = getDb();
    await ensureSchema(sql);
    const stop = await sql`SELECT value FROM n77_system_state WHERE key = 'emergency_stop' LIMIT 1`;
    if (stop[0]?.value?.stopped === true) return json(res, 423, { ok: false, error: "EMERGENCY_STOP_ACTIVE" });
    await sql`INSERT INTO n77_tasks (task_id, instruction, status, model) VALUES (${taskId}, ${instruction}, 'running', 'openai/gpt-oss-20b')`;
    await sql`INSERT INTO n77_audit_logs (actor, action, outcome, metadata) VALUES ('Owner', 'AI Director menerima instruksi', 'running', ${JSON.stringify({ taskId })}::jsonb)`;
  } catch (error) {
    return json(res, 503, { ok: false, error: "DATABASE_UNAVAILABLE", detail: error.message === "NEON_DATABASE_URL_NOT_CONFIGURED" ? "Neon belum dikonfigurasi." : "Neon tidak dapat dihubungi." });
  }
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
        temperature: 0.2,
        max_completion_tokens: 4096,
        reasoning_effort: "low",
        include_reasoning: false,
        messages: [
          { role: "system", content: "Anda adalah AI Director NUSATEK 77. Analisis instruksi Owner, buat rencana kerja terstruktur, pilih agen dari 12 peran: Executive Analyst, Researcher, Business Analyst, Finance, Developer, Marketing, Sales, Operations, Data Manager, Auditor, Security. Jangan mengaku telah menjalankan tindakan eksternal. Nyatakan batasan, risiko, dan hal yang memerlukan persetujuan Owner. Jawab dalam Bahasa Indonesia dengan ringkasan, rencana, agen yang ditugaskan, risiko, dan langkah berikutnya." },
          { role: "user", content: instruction }
        ]
      })
    });
    const payload = await response.json().catch(() => ({}));
    const result = payload?.choices?.[0]?.message?.content?.trim();
    if (!response.ok || !result) {
      const message = !response.ok ? (payload?.error?.message || "Provider AI menolak permintaan") : "Model mengembalikan jawaban kosong";
      await sql`UPDATE n77_tasks SET status = 'failed', error = ${message}, updated_at = NOW() WHERE task_id = ${taskId}`;
      await sql`INSERT INTO n77_audit_logs (actor, action, outcome, metadata) VALUES ('AI Director', 'Pemrosesan instruksi gagal', 'failed', ${JSON.stringify({ taskId, status: response.status, message })}::jsonb)`;
      return json(res, 502, { ok: false, taskId, error: message });
    }
    await sql`UPDATE n77_tasks SET status = 'completed', result = ${result}, updated_at = NOW() WHERE task_id = ${taskId}`;
    await sql`INSERT INTO n77_audit_logs (actor, action, outcome, metadata) VALUES ('AI Director', 'Instruksi selesai dianalisis', 'completed', ${JSON.stringify({ taskId })}::jsonb)`;
    return json(res, 200, { ok: true, taskId, status: "completed", model: process.env.GROQ_MODEL || "openai/gpt-oss-20b", result });
  } catch (error) {
    try {
      await sql`UPDATE n77_tasks SET status = 'failed', error = 'Internal processing error', updated_at = NOW() WHERE task_id = ${taskId}`;
    } catch {}
    return json(res, 502, { ok: false, taskId, error: "AI_PROVIDER_REQUEST_FAILED" });
  }
};
