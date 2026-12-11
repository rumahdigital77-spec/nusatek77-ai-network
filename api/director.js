const crypto = require("crypto");
const { getDb, ensureSchema, json, ownerAuthorized } = require("./_lib/db");

const MAX_INSTRUCTION = 8000;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

function isGenericRefusal(text) {
  const value = String(text || "").trim().toLowerCase();
  return /^(maaf|sorry|i cannot|i can't|i am unable|saya tidak dapat|saya tidak bisa)/i.test(value) && value.length < 700;
}

async function askGroq(apiKey, messages) {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.2,
      max_completion_tokens: 4096,
      reasoning_effort: "low",
      include_reasoning: false,
      messages
    })
  });
  const payload = await response.json().catch(() => ({}));
  const content = payload?.choices?.[0]?.message?.content;
  const result = typeof content === "string" ? content.trim() : "";
  if (!response.ok) {
    const error = new Error(payload?.error?.message || "Provider AI menolak permintaan");
    error.providerStatus = response.status;
    throw error;
  }
  return result;
}

const systemPrompt = [
  "Anda adalah AI Director NUSATEK 77 AI Network yang bekerja untuk Owner.",
  "Tujuan Anda adalah menyelesaikan sebanyak mungkin bagian instruksi Owner secara langsung dalam jawaban, bukan hanya membuat daftar rencana.",
  "Jangan memberi penolakan generik. Pahami maksud instruksi, pecah menjadi pekerjaan yang jelas, kerjakan analisis, perhitungan, rancangan, pemeriksaan berbasis informasi yang tersedia, dan hasil tertulis yang dapat diselesaikan saat ini.",
  "Jika sebagian tindakan memerlukan akses sistem, kredensial, alat, atau persetujuan eksternal yang belum tersedia, tetap tuntaskan bagian yang bisa dikerjakan; tandai hanya bagian yang terhalang, jelaskan penyebab spesifik, lalu berikan langkah aman yang diperlukan.",
  "Jangan mengaku telah mengakses server, database, file, akun, API, atau menjalankan perubahan jika Anda tidak benar-benar memiliki alat dan bukti eksekusinya.",
  "Jangan melewati kontrol keamanan, izin, persetujuan Owner, atau batas keselamatan. Untuk tindakan berisiko atau eksternal, siapkan hasil dan minta persetujuan yang relevan; jangan mengarang bahwa tindakan sudah dilakukan.",
  "Gunakan 12 peran berikut sebagai pembagian tanggung jawab analitis: Executive Analyst, Researcher, Business Analyst, Finance, Developer, Marketing, Sales, Operations, Data Manager, Auditor, Security, dan satu peran lintas fungsi untuk koordinasi. Jangan menyatakan worker aktif atau agen telah menjalankan tugas jika runtime worker belum tersedia.",
  "Jawab dalam Bahasa Indonesia. Format: Status pekerjaan; Hasil yang sudah dikerjakan; Pembagian peran; Bagian yang tertahan beserta alasan spesifik; Langkah berikutnya yang konkret.",
  "Berikan hasil yang langsung berguna. Hindari jawaban satu kalimat seperti 'Maaf, saya tidak dapat membantu permintaan tersebut'."
].join(" ");

function safeReviewResult(instruction) {
  return [
    "Status: PERLU TINJAUAN OWNER",
    "",
    "Instruksi sudah diterima dan dicatat. Model AI belum menghasilkan keluaran yang dapat diverifikasi, sehingga sistem tidak akan menandai pekerjaan ini sebagai selesai.",
    "",
    "Tindakan aman berikutnya:",
    "1. Pecah instruksi menjadi pekerjaan analisis dan pekerjaan yang membutuhkan akses eksternal.",
    "2. Selesaikan pekerjaan analisis terlebih dahulu setelah kemampuan worker tersedia.",
    "3. Untuk tindakan eksternal atau perubahan produksi, gunakan akses resmi dan persetujuan Owner.",
    "",
    "Instruksi yang menunggu pemrosesan ulang: " + instruction
  ].join("\n");
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "METHOD_NOT_ALLOWED" });
  const auth = ownerAuthorized(req);
  if (!auth.ok) return json(res, auth.status, { ok: false, error: auth.reason });

  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {}; }
  catch { return json(res, 400, { ok: false, error: "INVALID_JSON" }); }

  const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
  if (!instruction || instruction.length > MAX_INSTRUCTION) {
    return json(res, 400, { ok: false, error: "INSTRUCTION_REQUIRED_OR_TOO_LONG", maxLength: MAX_INSTRUCTION });
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return json(res, 503, { ok: false, error: "AI_PROVIDER_KEY_NOT_CONFIGURED", detail: "GROQ_API_KEY belum dikonfigurasi pada Vercel." });

  let sql;
  const taskId = crypto.randomUUID();
  try {
    sql = getDb();
    await ensureSchema(sql);
    const stop = await sql`SELECT value FROM n77_system_state WHERE key = 'emergency_stop' LIMIT 1`;
    if (stop[0]?.value?.stopped === true) return json(res, 423, { ok: false, error: "EMERGENCY_STOP_ACTIVE" });
    await sql`INSERT INTO n77_tasks (task_id, instruction, status, model) VALUES (${taskId}, ${instruction}, 'running', ${MODEL})`;
    await sql`INSERT INTO n77_audit_logs (actor, action, outcome, metadata) VALUES ('Owner', 'AI Director menerima instruksi', 'running', ${JSON.stringify({ taskId })}::jsonb)`;
  } catch (error) {
    return json(res, 503, {
      ok: false, error: "DATABASE_UNAVAILABLE",
      detail: error.message === "NEON_DATABASE_URL_NOT_CONFIGURED" ? "Neon belum dikonfigurasi." : "Neon tidak dapat dihubungi."
    });
  }

  try {
    let result = await askGroq(apiKey, [
      { role: "system", content: systemPrompt },
      { role: "user", content: instruction }
    ]);
    let retried = false;

    if (!result || isGenericRefusal(result)) {
      retried = true;
      result = await askGroq(apiKey, [
        { role: "system", content: systemPrompt + " Kerjakan semua bagian instruksi yang aman dan dapat dijawab. Jika ada bagian yang tidak dapat dilakukan, jangan berhenti pada penolakan; berikan hasil aman pengganti dan sebutkan batas spesifiknya." },
        { role: "user", content: "Proses instruksi Owner berikut secara konkret. Berikan pekerjaan yang dapat diselesaikan sekarang dan jangan mengklaim tindakan yang belum dilakukan:\n\n" + instruction }
      ]);
    }

    if (!result || isGenericRefusal(result)) {
      const review = safeReviewResult(instruction);
      await sql`UPDATE n77_tasks SET status = 'needs_review', result = ${review}, error = 'Model did not return an actionable response', updated_at = NOW() WHERE task_id = ${taskId}`;
      await sql`INSERT INTO n77_audit_logs (actor, action, outcome, metadata) VALUES ('AI Director', 'Instruksi memerlukan tinjauan', 'needs_review', ${JSON.stringify({ taskId, retried })}::jsonb)`;
      return json(res, 200, { ok: true, taskId, status: "needs_review", model: MODEL, result: review, retryAttempted: retried });
    }

    await sql`UPDATE n77_tasks SET status = 'completed', result = ${result}, error = NULL, updated_at = NOW() WHERE task_id = ${taskId}`;
    await sql`INSERT INTO n77_audit_logs (actor, action, outcome, metadata) VALUES ('AI Director', 'Instruksi selesai dianalisis', 'completed', ${JSON.stringify({ taskId, retryAttempted: retried })}::jsonb)`;
    return json(res, 200, { ok: true, taskId, status: "completed", model: MODEL, result, retryAttempted: retried });
  } catch (error) {
    const message = error.providerStatus
      ? "Provider AI gagal memproses permintaan (HTTP " + error.providerStatus + ")."
      : "Terjadi gangguan saat menghubungi provider AI.";
    try {
      await sql`UPDATE n77_tasks SET status = 'failed', error = ${message}, updated_at = NOW() WHERE task_id = ${taskId}`;
      await sql`INSERT INTO n77_audit_logs (actor, action, outcome, metadata) VALUES ('AI Director', 'Pemrosesan instruksi gagal', 'failed', ${JSON.stringify({ taskId, providerStatus: error.providerStatus || null, message })}::jsonb)`;
    } catch {}
    return json(res, 502, { ok: false, taskId, error: "AI_PROVIDER_REQUEST_FAILED", detail: message });
  }
};
