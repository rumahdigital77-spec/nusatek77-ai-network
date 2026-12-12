import { neon } from "@neondatabase/serverless";
import { authorized } from "../lib/owner-auth.js";

const AGENTS = [
  ["ai-director","AI Director","Koordinasi instruksi Owner dan pembagian tugas"],
  ["executive-analyst","AI Executive Analyst","Laporan eksekutif dan KPI"],
  ["researcher","AI Researcher","Riset pasar dan kompetitor"],
  ["business-analyst","AI Business Analyst","Kelayakan usaha dan risiko"],
  ["finance","AI Finance","Anggaran dan analisis keuangan"],
  ["developer","AI Developer","Audit kode dan pengembangan aplikasi"],
  ["marketing","AI Marketing","Strategi pemasaran dan draf konten"],
  ["sales","AI Sales","Penjualan dan pengelolaan prospek"],
  ["operations","AI Operations","Operasional dan SOP"],
  ["hr","AI HR","Rekrutmen, pengembangan SDM, dan kebijakan HR"],
  ["legal","AI Legal","Telaah kontrak, kepatuhan, dan risiko hukum"],
  ["customer-service","AI Customer Service","Layanan pelanggan, respons, dan eskalasi"],
  ["data-analyst","AI Data Analyst","Analisis data, kualitas, dan insight"],
  ["android-app-builder","AI Android App Builder","Desain UI aplikasi, konversi website ke Android, pengembangan aplikasi Android, build dan validasi APK/AAB"]
];


async function setupDatabase(sql) {
  await sql`CREATE TABLE IF NOT EXISTS agent_registry (slug text PRIMARY KEY, name text NOT NULL, description text NOT NULL, ordinal integer NOT NULL UNIQUE, enabled boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS system_control (id integer PRIMARY KEY CHECK (id = 1), emergency_stop boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS agent_tasks (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, agent_slug text NOT NULL REFERENCES agent_registry(slug), instruction text NOT NULL CHECK (char_length(instruction) BETWEEN 1 AND 4000), status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','completed','cancelled')), result text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS agent_tasks_status_created_idx ON agent_tasks(status, created_at DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS agent_audit_events (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL, action text NOT NULL, detail text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`;
  await sql`UPDATE agent_registry SET enabled=false, ordinal=ordinal+100 WHERE slug IN ('data-manager','auditor','security')`;
  await sql`UPDATE agent_registry SET ordinal=ordinal+100 WHERE slug IN ('android-app-builder','hr','legal','customer-service','data-analyst')`;
  for (const [ordinal, agent] of AGENTS.entries()) {
    await sql`INSERT INTO agent_registry(slug, name, description, ordinal) VALUES (${agent[0]}, ${agent[1]}, ${agent[2]}, ${ordinal + 1}) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, ordinal = EXCLUDED.ordinal`;
  }
  await sql`INSERT INTO system_control(id, emergency_stop) VALUES (1, false) ON CONFLICT (id) DO NOTHING`;
  await sql`INSERT INTO agent_audit_events(actor, action, detail) SELECT 'owner', 'database-initialized', 'Skema Free Agent Mode disiapkan oleh Owner' WHERE NOT EXISTS (SELECT 1 FROM agent_audit_events WHERE action = 'database-initialized')`;
}
function agentOutput(slug, instruction) {
  const task = String(instruction || "").trim().slice(0, 4000);
  const guidance = {
    "ai-director": "Rencana: pecah instruksi menjadi sasaran terukur, tugaskan spesialis, minta bukti, minta AI Auditor memeriksa, lalu ajukan keputusan berisiko kepada Owner.",
    "executive-analyst": "Kerangka laporan: ringkasan eksekutif, KPI dan periode, perubahan terhadap baseline, penyebab, risiko, rekomendasi, pemilik tindakan, tenggat. Data numerik belum tersedia; jangan mengarang angka.",
    "researcher": "Kerangka riset: definisikan pertanyaan, wilayah dan periode, kumpulkan sumber primer, bandingkan alternatif, catat tanggal dan keterbatasan. Riset web eksternal belum dijalankan dalam mode Rp0.",
    "business-analyst": "Kerangka kelayakan: pelanggan sasaran, masalah, proposisi nilai, model pendapatan, biaya tetap/variabel, modal, risiko, dan skenario. Angka wajib berasal dari data Owner.",
    "finance": "Kerangka keuangan: saldo awal, pemasukan, biaya, arus kas, kewajiban, proyeksi, asumsi, dan rekonsiliasi. Tidak ada data keuangan yang diakses.",
    "developer": "Rencana teknis: reproduksi masalah, akar sebab, perubahan terkecil, tes, tinjau keamanan, preview, persetujuan Owner sebelum rilis produksi.",
    "marketing": "Kerangka pemasaran: audiens, tujuan, pesan utama, bukti klaim, kanal, CTA, jadwal, metrik. Hasil hanya draf; tidak dipublikasikan.",
    "sales": "Kerangka penjualan: segmentasi prospek, kebutuhan, kualifikasi, nilai penawaran, tindak lanjut, dan status CRM. Tidak menghubungi prospek.",
    "operations": "Kerangka operasional: proses saat ini, pemilik, input/output, SLA, kontrol kualitas, pengecualian, eskalasi, dan versi SOP.",
    "data-manager": "Rencana data: inventaris sumber, klasifikasi, pemilik, kualitas, retensi, akses minimum, backup, dan aturan perubahan. Tidak membaca data bisnis.",
    "auditor": "Checklist audit: otorisasi, kelengkapan bukti, konsistensi, pemisahan tugas, risiko, pengecualian, dan tindak lanjut. Kesimpulan final memerlukan bukti.",
    "security": "Checklist keamanan: autentikasi, otorisasi server-side, secret management, validasi input, rate limit, audit trail, backup, dan respons insiden. Tidak melakukan pemindaian eksternal.",
    "hr": "Kerangka HR: kebutuhan posisi, kompetensi, proses rekrutmen, onboarding, pelatihan, evaluasi, retensi, dan kepatuhan ketenagakerjaan. Jangan menyimpulkan hukum tanpa sumber yang berlaku.",
    "legal": "Telaah awal: identifikasi yurisdiksi, para pihak, kewajiban, risiko, klausul, tenggat, dan pertanyaan untuk penasihat hukum. Bukan nasihat hukum final.",
    "customer-service": "Kerangka layanan: pahami masalah pelanggan, rangkum fakta, susun jawaban empatik, tentukan SLA dan eskalasi. Jangan mengirim pesan ke pelanggan.",
    "data-analyst": "Analisis data hanya dari dataset yang dilampirkan: validasi kolom, kualitas, tren, anomali, metode, keterbatasan, dan insight. Jangan mengarang angka.",
    "android-app-builder": "Alur Android: terima spesifikasi dan desain dari AI Director/Business Analyst; koordinasikan source code dengan AI Developer; siapkan konfigurasi Android (WebView/Capacitor atau native sesuai kebutuhan), signing dan build APK/AAB pada runner Android yang tersedia; periksa log build, kompatibilitas, izin, keamanan, ukuran, dan hasil instalasi; serahkan artefak hanya setelah QA/Auditor lulus. Jika Android SDK/runner/keystore tidak tersedia, laporkan sebagai prasyarat yang belum tersedia dan jangan mengklaim APK/AAB sudah dibuat.",
  };
  return ["MODE GRATIS — EKSEKUSI BERBASIS ATURAN (BUKAN LLM).","Instruksi: " + task,guidance[slug] || "Susun langkah kerja, bukti, risiko, dan kriteria selesai.","Batasan: tidak memakai GPT/Gemini/Claude, tidak mengakses sistem eksternal, tidak mengirim pesan, tidak membelanjakan uang, dan tidak mengubah data produksi."].join("\n\n");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET" && req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "Method not allowed" }); }
  if (!authorized(req)) return res.status(401).json({ error: "Owner authorization required" });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: "Neon DATABASE_URL is not configured" });
  try {
    const sql = neon(process.env.DATABASE_URL);
    const body = req.method === "POST" ? (typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {})) : {};
    if (body.action === "setup") {
      await setupDatabase(sql);
      return res.status(200).json({ ok: true, setup: true, message: "Neon database siap; 13 agen spesialis dan AI Director terdaftar." });
    }
    const [control] = await sql`SELECT emergency_stop FROM system_control WHERE id = 1`;
    if (req.method === "GET") {
      const agents = await sql`SELECT slug, name, description, enabled FROM agent_registry WHERE enabled=true ORDER BY ordinal`;
      const tasks = await sql`SELECT id, agent_slug, instruction, status, result, created_at, updated_at FROM agent_tasks ORDER BY created_at DESC LIMIT 50`;
      const audit = await sql`SELECT id, actor, action, detail, created_at FROM agent_audit_events ORDER BY created_at DESC LIMIT 50`;
      return res.status(200).json({ mode: "free-rule-based", emergencyStop: !!control?.emergency_stop, agents, tasks, audit });
    }
    if (body.action === "stop" || body.action === "resume") {
      await sql`UPDATE system_control SET emergency_stop = ${body.action === "stop"}, updated_at = now() WHERE id = 1`;
      await sql`INSERT INTO agent_audit_events(actor, action, detail) VALUES ('owner', ${"emergency-" + body.action}, 'Owner mengubah Emergency Stop')`;
      return res.status(200).json({ ok: true, emergencyStop: body.action === "stop" });
    }
    if (body.action === "enqueue") {
      if (control?.emergency_stop) return res.status(423).json({ error: "Emergency Stop is active" });
      const agent = AGENTS.find((item) => item[0] === body.agentSlug), instruction = String(body.instruction || "").trim();
      if (!agent || !instruction || instruction.length > 4000) return res.status(400).json({ error: "Valid agentSlug and instruction (1-4000 chars) are required" });
      const [task] = await sql`INSERT INTO agent_tasks(agent_slug, instruction, status)
        SELECT a.slug, ${instruction}, 'queued' FROM agent_registry a
        WHERE a.slug = ${agent[0]} AND a.enabled = true
          AND EXISTS (SELECT 1 FROM system_control s WHERE s.id = 1 AND s.emergency_stop = false FOR SHARE)
        RETURNING id, agent_slug, instruction, status, created_at`;
      if (!task) {
        const [latest] = await sql`SELECT emergency_stop FROM system_control WHERE id = 1`;
        if (latest?.emergency_stop) return res.status(423).json({ error: "Emergency Stop is active" });
        return res.status(409).json({ error: "Agent is not enabled in the registry" });
      }
      await sql`INSERT INTO agent_audit_events(actor, action, detail) VALUES ('owner', 'task-enqueued', ${"Tugas dibuat untuk " + agent[1]})`;
      return res.status(201).json({ task });
    }
    if (body.action === "run") {
      if (control?.emergency_stop) return res.status(423).json({ error: "Emergency Stop is active" });
      const [task] = await sql`SELECT t.id, t.agent_slug, t.instruction FROM agent_tasks t JOIN agent_registry a ON a.slug = t.agent_slug WHERE t.id = ${String(body.taskId || "")} AND t.status = 'queued' AND a.enabled = true`;
      if (!task) return res.status(404).json({ error: "Queued task not found" });
      const result = agentOutput(task.agent_slug, task.instruction);
      const [updated] = await sql`UPDATE agent_tasks SET status = 'completed', result = ${result}, updated_at = now() WHERE id = ${task.id} AND status = 'queued' AND EXISTS (SELECT 1 FROM system_control WHERE id = 1 AND emergency_stop = false FOR SHARE) AND EXISTS (SELECT 1 FROM agent_registry WHERE slug = ${task.agent_slug} AND enabled = true) RETURNING id, agent_slug, status, result, updated_at`;
      if (!updated) {
        const [latestControl] = await sql`SELECT emergency_stop FROM system_control WHERE id = 1`;
        if (latestControl?.emergency_stop) return res.status(423).json({ error: "Emergency Stop is active" });
        return res.status(409).json({ error: "Task was already processed; refresh the task list" });
      }
      await sql`INSERT INTO agent_audit_events(actor, action, detail) VALUES (${task.agent_slug}, 'task-completed-rule-mode', ${"Tugas " + task.id + " diselesaikan dengan template aturan"})`;
      return res.status(200).json({ task: updated });
    }
    return res.status(400).json({ error: "Action must be enqueue, run, stop, or resume" });
  } catch (error) {
    console.error("NUSATEK free-agent API failure", error?.message || "unknown");
    return res.status(500).json({ error: "Internal service error. Check server logs." });
  }
}
