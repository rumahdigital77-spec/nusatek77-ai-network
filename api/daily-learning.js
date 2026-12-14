import { neon } from "@neondatabase/serverless";
import { timingSafeEqual } from "node:crypto";
import { authorized } from "../lib/owner-auth.js";
import { modelCall, AGENTS } from "./director.js";

function equalSecret(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
}
function localDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
function bodyOf(req) {
  if (!req.body) return {};
  return typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
}
async function ensureLearningSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS agent_learning_runs (
    run_date date PRIMARY KEY,
    status text NOT NULL DEFAULT 'pending',
    total_agents integer NOT NULL DEFAULT 13,
    completed_agents integer NOT NULL DEFAULT 0,
    failed_agents integer NOT NULL DEFAULT 0,
    started_at timestamptz,
    completed_at timestamptz,
    error text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS agent_learning_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_date date NOT NULL,
    agent_slug text NOT NULL,
    agent_name text NOT NULL,
    status text NOT NULL,
    detail text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS agent_learning_events_date_idx
    ON agent_learning_events(run_date DESC, created_at DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS agent_skill_reports (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    report_date date NOT NULL,
    agent_slug text NOT NULL,
    agent_name text NOT NULL,
    skill_name text NOT NULL,
    version text NOT NULL,
    learning_status text NOT NULL DEFAULT 'not_started',
    artifact_status text NOT NULL DEFAULT 'not_created',
    storage_status text NOT NULL DEFAULT 'not_stored',
    test_status text NOT NULL DEFAULT 'not_tested',
    approval_status text NOT NULL DEFAULT 'not_required',
    application_status text NOT NULL DEFAULT 'not_applied',
    summary text NOT NULL DEFAULT '',
    artifact_content text NOT NULL DEFAULT '',
    sources jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(report_date, agent_slug, version)
  )`;
  await sql`CREATE INDEX IF NOT EXISTS agent_skill_reports_date_idx
    ON agent_skill_reports(report_date DESC, agent_name)`;
  await sql`ALTER TABLE agent_skill_reports ADD COLUMN IF NOT EXISTS parent_version text`;
}
async function previousSkill(sql, slug) {
  const [row] = await sql`SELECT skill_name, version, artifact_content
    FROM agent_skill_reports
    WHERE agent_slug=${slug} AND learning_status='completed'
    ORDER BY report_date DESC, updated_at DESC LIMIT 1`;
  return row || null;
}
async function saveResult(sql, date, agent, version, result, error, parentVersion = null) {
  const [slug, name] = agent;
  const ok = !error;
  const summary = ok ? String(result).replace(/\s+/g, " ").slice(0, 900) : String(error).slice(0, 900);
  await Promise.all([
    sql`INSERT INTO agent_skill_reports
      (report_date,agent_slug,agent_name,skill_name,version,parent_version,learning_status,artifact_status,
       storage_status,test_status,approval_status,application_status,summary,artifact_content,sources)
      VALUES (${date},${slug},${name},${name + " Daily Skill Refresh"},${version},${parentVersion},
        ${ok ? "completed" : "failed"},${ok ? "created" : "not_created"},
        ${ok ? "stored_in_skill_registry" : "failed"},'not_tested',
        'draft_only_no_change_requested','not_applied',${summary},${ok ? String(result) : ""},
        '[]'::jsonb)
      ON CONFLICT (report_date,agent_slug,version) DO UPDATE SET
        learning_status=EXCLUDED.learning_status, artifact_status=EXCLUDED.artifact_status,
        storage_status=EXCLUDED.storage_status, test_status=EXCLUDED.test_status,
        approval_status=EXCLUDED.approval_status, application_status=EXCLUDED.application_status,
        summary=EXCLUDED.summary, artifact_content=EXCLUDED.artifact_content, updated_at=now()`,
    sql`INSERT INTO agent_learning_events(run_date,agent_slug,agent_name,status,detail)
      VALUES (${date},${slug},${name},${ok ? "completed" : "failed"},${ok ? "Skill draft tersimpan; menunggu pengujian dan persetujuan Owner." : String(error).slice(0,900)})`
  ]);
  return ok;
}
async function runDailyLearning(sql) {
  await ensureLearningSchema(sql);
  const date = localDate();
  await sql`INSERT INTO agent_learning_runs(run_date,status,total_agents)
    VALUES (${date},'pending',${AGENTS.length}) ON CONFLICT (run_date) DO NOTHING`;
  const [claimed] = await sql`UPDATE agent_learning_runs SET status='running',total_agents=${AGENTS.length},
    started_at=now(),completed_at=NULL,error=NULL,updated_at=now()
    WHERE run_date=${date} AND (status IN ('pending','failed','partial')
      OR (status='running' AND started_at < now()-interval '30 minutes'))
    RETURNING run_date`;
  if (!claimed) {
    const [existing] = await sql`SELECT status,completed_agents,failed_agents,total_agents
      FROM agent_learning_runs WHERE run_date=${date}`;
    return { skipped: true, reason: "daily_run_already_claimed_or_completed", ...existing, runDate: date };
  }

  const version = "AUTO-" + date.replaceAll("-", "") + "-v2";
  let completed = 0, failed = 0;
  const concurrency = AGENTS.length;
  for (let offset = 0; offset < AGENTS.length; offset += concurrency) {
    const batch = AGENTS.slice(offset, offset + concurrency);
    const outcomes = await Promise.all(batch.map(async agent => {
      const [slug, name, capability] = agent;
      try {
        const previous = await previousSkill(sql, slug);
        const prompt = [
          "Lakukan siklus pembaruan kompetensi harian untuk peran " + name + " (" + slug + ").",
          "Kapabilitas peran: " + capability + ".",
          "Skill sebelumnya: " + (previous ? previous.skill_name + " " + previous.version + "\n" + String(previous.artifact_content || "").slice(0, 3500) : "Belum ada artefak sebelumnya."),
          "Buat artefak skill yang lebih operasional dan dapat diuji: tujuan, prosedur langkah demi langkah, checklist mutu, contoh aman, metrik evaluasi, dan hal yang masih membutuhkan data Owner.",
          "Evaluasi kelemahan artefak sebelumnya dan jelaskan perubahan yang benar-benar dilakukan. Jangan mengarang log, angka kinerja, eksperimen, hasil tes, atau sumber yang tidak dibaca.",
          "Aplikasi ini tidak menyediakan penjelajahan web untuk job ini. Nyatakan dengan jelas bahwa pembaruan berdasarkan pengetahuan model dan artefak internal yang tersedia, bukan riset web langsung.",
          "Jangan mengubah sistem, jangan menerapkan skill, jangan melakukan tindakan eksternal. Artefak harus berupa draft untuk diuji dan disetujui Owner.",
          "Gunakan Bahasa Indonesia. Panjang 400-700 kata. Jangan keluarkan JSON; gunakan Markdown dengan judul dan bagian yang jelas."
        ].join("\n\n");
        const result = await modelCall(
          "Anda adalah agen spesialis NUSATEK 77 dalam proses pembelajaran terjadwal. Hasil harus jujur, dapat diuji, tidak mengarang bukti, dan tidak mengubah sistem.",
          prompt, 900, { timeoutMs: 15000, retry: false }
        );
        if (!result || result.trim().length < 180) throw new Error("Artefak belajar terlalu pendek atau kosong.");
        return { agent, result, error: null, parentVersion: previous?.version || null };
      } catch (error) {
        return { agent, result: "", error: String(error?.message || "Model gagal").slice(0, 900), parentVersion: null };
      }
    }));
    const saved = await Promise.all(outcomes.map(item =>
      saveResult(sql, date, item.agent, version, item.result, item.error, item.parentVersion)
    ));
    for (const ok of saved) {
      if (ok) completed++; else failed++;
    }
    await sql`UPDATE agent_learning_runs SET completed_agents=${completed},failed_agents=${failed},updated_at=now()
      WHERE run_date=${date}`;
  }

  const status = failed === 0 ? "completed" : completed === 0 ? "failed" : "partial";
  await sql`UPDATE agent_learning_runs SET status=${status},completed_agents=${completed},
    failed_agents=${failed},completed_at=now(),updated_at=now(),
    error=${failed ? failed + " agen gagal; periksa agent_learning_events." : null}
    WHERE run_date=${date}`;
  return { runDate: date, status, totalAgents: AGENTS.length, completedAgents: completed, failedAgents: failed,
    note: "Artefak tersimpan sebagai draft; belum diuji dan belum diterapkan ke runtime." };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "POST") {
    if (!authorized(req)) return res.status(401).json({ error: "Owner authorization required" });
    if (bodyOf(req).action !== "diagnose") return res.status(400).json({ error: "Gunakan action diagnose untuk pemeriksaan tanpa perubahan." });
    const configured = ["GROQ_API_KEY", "GEMINI_API_KEY", "OPENROUTER_API_KEY"].filter(key => !!process.env[key]);
    let database = "not_configured";
    if (process.env.DATABASE_URL) {
      try {
        const sql = neon(process.env.DATABASE_URL);
        await sql`SELECT now() AS checked_at`;
        database = "connected";
      } catch { database = "error"; }
    }
    return res.status(200).json({
      mode: "diagnostic_only_no_writes",
      environment: process.env.VERCEL_ENV || "unknown",
      database,
      freeProvidersConfigured: configured,
      cronSecretConfigured: !!process.env.CRON_SECRET,
      agentCount: AGENTS.length,
      schedule: "07:00 Asia/Makassar (23:00 UTC daily)",
      canRunAutomatically: database === "connected" && configured.length > 0 && !!process.env.CRON_SECRET,
      productionCronOnly: true
    });
  }
  if (req.method !== "GET") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "Method not allowed" }); }
  const supplied = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!process.env.CRON_SECRET || !equalSecret(supplied, process.env.CRON_SECRET)) {
    return res.status(401).json({ error: "Cron authorization required" });
  }
  if (process.env.VERCEL_ENV !== "production") return res.status(409).json({ error: "Scheduled learning only runs in Production." });
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: "Neon DATABASE_URL is not configured." });
  try {
    const result = await runDailyLearning(neon(process.env.DATABASE_URL));
    return res.status(200).json(result);
  } catch (error) {
    console.error("NUSATEK daily learning failed:", error?.message || "unknown");
    return res.status(500).json({ error: "Daily learning failed. Check Vercel function logs and agent_learning_runs." });
  }
}
