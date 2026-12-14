import { neon } from "@neondatabase/serverless";
import { authorized, sameOrigin } from "../lib/owner-auth.js";
import { createHash } from "node:crypto";
import { modelCall } from "./director.js";

const SEED_DATE = "2026-12-13";
// Preview normally never writes. Set SKILL_REPORTS_PREVIEW_WRITE=1 in Vercel Preview to test memory saving there.
const LIVE = process.env.VERCEL_ENV === "production" || process.env.SKILL_REPORTS_PREVIEW_WRITE === "1";
function makassarDate() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const v = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return v.year + "-" + v.month + "-" + v.day;
}
async function upsertApplied(sql, row, reportDate) {
  await sql`INSERT INTO agent_applied_skills(agent_slug,agent_name,skill_name,version,artifact_content,source_report_date,approved_at,updated_at)
    VALUES (${row.agent_slug},${row.agent_name},${row.skill_name},${row.version},${row.artifact_content},${reportDate},now(),now())
    ON CONFLICT(agent_slug,version) DO NOTHING`;
}
// Must match the 13 specialist slugs exported by api/director.js and api/daily-learning.js.
const REQUIRED_SKILL_AGENTS = [
  "executive-analyst","researcher","business-analyst","finance","developer",
  "marketing","sales","operations","hr","legal","customer-service","data-analyst",
  "android-app-builder"
];
const SEED = [
  ["executive-analyst","Executive Analyst","Decision Brief & Scenario Review","EA-DECISION-v1.1","Decision brief berbasis bukti, opsi, skenario, risiko, tingkat keyakinan, dan keputusan Owner.","Template: keputusan; fakta dan sumber; asumsi; minimal dua opsi; biaya/manfaat/risiko; skenario; rekomendasi; persetujuan Owner.","https://www.ifrs.org/supporting-implementation/supporting-materials-by-ifrs-standards/management-commentary/"],
  ["researcher","Researcher","Evidence Synthesis & Source Quality","RES-EVIDENCE-v1.1","Protokol riset, kriteria inklusi/eksklusi, tabel klaim-bukti, konflik sumber, dan tingkat keyakinan.","SOP: rumuskan pertanyaan; cari sumber primer dan independen; catat tanggal; tetapkan kriteria; petakan klaim ke bukti; tandai konflik dan keterbatasan.","https://www.cochranelibrary.com/about/about-cochrane-reviews"],
  ["business-analyst","Business Analyst","Requirement Traceability & Acceptance Criteria","BA-TRACE-v1.1","Matriks kebutuhan Owner yang terhubung ke desain, acceptance criteria, test case, status, dan bukti.","Matriks: REQ-ID; kebutuhan; alasan bisnis; prioritas; desain; Given/When/Then; test case; status; bukti.","https://www.iiba.org/knowledgehub/the-business-analysis-standard/"],
  ["finance","Finance","Cash Flow & Forecast Control","FIN-CASH-v1.1","Checklist arus kas dan rolling forecast dengan klasifikasi, asumsi, skenario, dan rekonsiliasi.","Checklist: saldo awal; operasi/investasi/pendanaan; tanggal jatuh tempo; probabilitas; skenario; saldo akhir; rekonsiliasi; asumsi.","https://www.ifrs.org/issued-standards/list-of-standards/ias-7-statement-of-cash-flows/"],
  ["developer","Developer","Secure Delivery & Test Gate","DEV-DELIVERY-v1.1","Release checklist untuk branch, test, lint/build, dependency dan secret scan, otorisasi, preview, persetujuan Owner, dan rollback.","Gate: requirement; branch terpisah; unit/integration test; lint/build; dependency/secret scan; auth; isolasi data; preview; approval; smoke test; rollback.","https://owasp.org/www-project-application-security-verification-standard/"],
  ["marketing","Marketing","Evidence-Led Content & Conversion Measurement","MKT-CONTENT-v1.1","Content brief berbasis kebutuhan audiens, bukti, CTA, event konversi, sumber traffic, target, dan hasil.","Brief: persona; masalah; intent; nilai; bukti; format; CTA; event konversi; sumber/medium; target; hasil; evaluasi.","https://developers.google.com/search/docs/fundamentals/creating-helpful-content"],
  ["sales","Sales","Qualification, Stage Evidence & Forecast Hygiene","SALES-PIPELINE-v1.1","Stage-exit checklist dengan bukti pelanggan, next step bertanggal, pemilik, dan forecast pipeline.","Checklist: lead; qualified; solution fit; decision; commit; closed; nilai pipeline; conversion; umur peluang; win rate; forecast vs actual; lost reason.","https://www.salesforce.com/resources/articles/sales-pipeline/"],
  ["operations","Operations","Incident Command, Runbook & Learning Loop","OPS-INCIDENT-v1.1","Runbook insiden dengan Incident Lead, severity, komunikasi, mitigasi, pemulihan, postmortem, dan action item.","Runbook: gejala/dampak; severity; lead; peran; mitigasi/rollback; verifikasi; postmortem; action item dan pemilik.","https://sre.google/resources/practices-and-processes/incident-management-guide/"],
  ["hr","HR","People Operations & Fair Hiring","HR-PEOPLE-v1.0","Kerangka kebutuhan posisi, kompetensi, rekrutmen adil, onboarding, pengembangan, evaluasi, dan retensi.","Prosedur: job analysis; kriteria terkait pekerjaan; proses seleksi konsisten; privasi kandidat; onboarding; pelatihan; evaluasi; dokumentasi; eskalasi kepatuhan lokal.","https://www.cipd.org/en/knowledge/"],
  ["legal","Legal","Contract Review & Compliance Triage","LEGAL-REVIEW-v1.0","Checklist telaah kontrak dan kepatuhan dengan yurisdiksi, para pihak, kewajiban, risiko, tenggat, dan eskalasi penasihat hukum.","Checklist: yurisdiksi; para pihak; kewenangan; ruang lingkup; pembayaran; SLA; data/IP; kerahasiaan; tanggung jawab; terminasi; sengketa; tanggal; isu untuk penasihat hukum. Bukan nasihat hukum final.","https://www.americanbar.org/groups/business_law/"],
  ["customer-service","Customer Service","Customer Resolution & Escalation","CS-RESOLUTION-v1.0","Alur layanan pelanggan yang mengutamakan identifikasi masalah, verifikasi fakta, respons empatik, penyelesaian, SLA, dan eskalasi.","Alur: dengarkan; rangkum; verifikasi; tentukan dampak/prioritas; berikan opsi yang diizinkan; catat; konfirmasi penyelesaian; eskalasi; tindak lanjut.","https://www.zendesk.com/blog/customer-service/"],
  ["data-analyst","Data Analyst","Data Quality, Reproducible Analysis & Insight","DA-QUALITY-v1.0","Analisis data yang dapat direproduksi dengan pemeriksaan kualitas, definisi metrik, metode, tren, anomali, dan batas kesimpulan.","Prosedur: validasi sumber/skema; missingness; duplikasi; konsistensi; definisi metrik; metode; hitung ulang; visualisasi; anomali; keterbatasan; rekomendasi.","https://www.nist.gov/data"],
  ["android-app-builder","Android App Builder","Android Project Delivery & APK Verification","APK-DELIVERY-v1.1","Panduan Android: requirement, struktur proyek, UI, SDK, build APK/AAB, pengujian, signing aman, artefak, dan rilis Preview.","Prosedur: tetapkan package ID/minSdk/targetSdk; requirement dan layar; implementasi Kotlin; Gradle build; uji instalasi/alur; catat log; checksum/versi; simpan artefak; jangan commit signing key; rilis setelah QA dan approval Owner.","https://developer.android.com/build"]
];

function toDateOnly(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value ?? "");
  // PostgreSQL DATE values may be returned as Date objects by the Neon driver.
  // Never pass Date.prototype.toString() (for example, "Sat Dec 12 ...") to a DATE column.
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text;
}

async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS director_run_audits (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, run_id bigint NOT NULL UNIQUE,
    status text NOT NULL DEFAULT 'needs_revision', result text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
  )`;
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
  await sql`CREATE INDEX IF NOT EXISTS agent_skill_reports_date_idx ON agent_skill_reports(report_date DESC, agent_name)`;
  // Durable approved knowledge is independent from the dated report archive.
  await sql`CREATE TABLE IF NOT EXISTS agent_applied_skills (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    agent_slug text NOT NULL, agent_name text NOT NULL, skill_name text NOT NULL,
    version text NOT NULL, artifact_content text NOT NULL DEFAULT '',
    source_report_date date, approved_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(agent_slug,version)
  )`;
  await sql`CREATE INDEX IF NOT EXISTS agent_applied_skills_agent_idx ON agent_applied_skills(agent_slug,approved_at DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS agent_skill_version_history (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, agent_slug text NOT NULL, agent_name text NOT NULL, skill_name text NOT NULL, version text NOT NULL, parent_version text, artifact_hash text NOT NULL, artifact_content text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(agent_slug,version))`;
  await sql`CREATE TABLE IF NOT EXISTS agent_skill_version_events (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, agent_slug text NOT NULL, version text NOT NULL, event_type text NOT NULL, actor text NOT NULL DEFAULT 'system', evidence jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now())`;
  await sql`INSERT INTO agent_skill_version_history(agent_slug,agent_name,skill_name,version,artifact_hash,artifact_content) SELECT DISTINCT ON(agent_slug,version) agent_slug,agent_name,skill_name,version,md5(artifact_content),artifact_content FROM agent_skill_reports WHERE COALESCE(artifact_content,'')<>'' ORDER BY agent_slug,version,updated_at DESC ON CONFLICT(agent_slug,version) DO NOTHING`;

  await sql`ALTER TABLE agent_applied_skills ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true`;
  await sql`ALTER TABLE agent_applied_skills ADD COLUMN IF NOT EXISTS revoked_at timestamptz`;
  await sql`ALTER TABLE agent_skill_reports ADD COLUMN IF NOT EXISTS parent_version text`;
  await sql`ALTER TABLE agent_skill_reports ADD COLUMN IF NOT EXISTS artifact_hash text`;
  await sql`ALTER TABLE agent_skill_reports ADD COLUMN IF NOT EXISTS test_evidence jsonb NOT NULL DEFAULT '{}'::jsonb`;
  await sql`CREATE TABLE IF NOT EXISTS agent_skill_version_history (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, agent_slug text NOT NULL, agent_name text NOT NULL, skill_name text NOT NULL, version text NOT NULL, parent_version text, artifact_hash text NOT NULL, artifact_content text NOT NULL, test_status text NOT NULL DEFAULT 'not_tested', test_evidence jsonb NOT NULL DEFAULT '{}'::jsonb, recorded_at timestamptz NOT NULL DEFAULT now(), UNIQUE(agent_slug,version))`;
  // Forward-only compatibility migration for databases created by earlier releases.
  // ALTER ... IF NOT EXISTS preserves every existing version and artifact.
  await sql`ALTER TABLE agent_skill_version_history ADD COLUMN IF NOT EXISTS parent_version text`;
  await sql`ALTER TABLE agent_skill_version_history ADD COLUMN IF NOT EXISTS artifact_hash text`;
  await sql`ALTER TABLE agent_skill_version_history ADD COLUMN IF NOT EXISTS artifact_content text NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE agent_skill_version_history ADD COLUMN IF NOT EXISTS test_status text NOT NULL DEFAULT 'not_tested'`;
  await sql`ALTER TABLE agent_skill_version_history ADD COLUMN IF NOT EXISTS test_evidence jsonb NOT NULL DEFAULT '{}'::jsonb`;
  await sql`ALTER TABLE agent_skill_version_history ADD COLUMN IF NOT EXISTS recorded_at timestamptz NOT NULL DEFAULT now()`;
  await sql`ALTER TABLE agent_skill_version_history ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now()`;
  await sql`INSERT INTO agent_skill_version_history(agent_slug,agent_name,skill_name,version,artifact_hash,artifact_content,test_status,test_evidence)
    SELECT DISTINCT ON(agent_slug,version) agent_slug,agent_name,skill_name,version,
      COALESCE(artifact_hash,md5(artifact_content)),artifact_content,test_status,COALESCE(test_evidence,'{}'::jsonb)
    FROM agent_skill_reports WHERE COALESCE(artifact_content,'')<>'' ORDER BY agent_slug,version,updated_at DESC
    ON CONFLICT(agent_slug,version) DO NOTHING`;
  await sql`CREATE OR REPLACE FUNCTION prevent_skill_history_mutation() RETURNS trigger LANGUAGE plpgsql AS $ BEGIN RAISE EXCEPTION 'Skill history is append-only'; END; $`;
  await sql`DROP TRIGGER IF EXISTS agent_skill_version_history_immutable ON agent_skill_version_history`;
  await sql`CREATE TRIGGER agent_skill_version_history_immutable BEFORE UPDATE OR DELETE ON agent_skill_version_history FOR EACH ROW EXECUTE FUNCTION prevent_skill_history_mutation()`;
  await sql`DROP TRIGGER IF EXISTS agent_applied_skills_no_delete ON agent_applied_skills`;
  await sql`CREATE TRIGGER agent_applied_skills_no_delete BEFORE DELETE ON agent_applied_skills FOR EACH ROW EXECUTE FUNCTION prevent_skill_history_mutation()`;
  // Backfill every skill already approved before this registry existed.
  await sql`INSERT INTO agent_applied_skills(agent_slug,agent_name,skill_name,version,artifact_content,source_report_date,approved_at,updated_at)
    SELECT DISTINCT ON (agent_slug,version) agent_slug,agent_name,skill_name,version,artifact_content,report_date,COALESCE(updated_at,now()),now()
    FROM agent_skill_reports WHERE approval_status='approved_by_owner' AND application_status='applied_to_agent_runtime'
    ORDER BY agent_slug,version,updated_at DESC
    ON CONFLICT (agent_slug,version) DO UPDATE SET agent_name=EXCLUDED.agent_name,skill_name=EXCLUDED.skill_name,
      artifact_content=EXCLUDED.artifact_content,source_report_date=EXCLUDED.source_report_date,approved_at=EXCLUDED.approved_at,updated_at=now()`;
  await sql`CREATE TABLE IF NOT EXISTS agent_learning_runs (
    run_date date PRIMARY KEY, status text NOT NULL DEFAULT 'pending',
    total_agents integer NOT NULL DEFAULT 13, completed_agents integer NOT NULL DEFAULT 0,
    failed_agents integer NOT NULL DEFAULT 0, started_at timestamptz, completed_at timestamptz,
    error text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS agent_learning_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, run_date date NOT NULL,
    agent_slug text NOT NULL, agent_name text NOT NULL, status text NOT NULL,
    detail text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS agent_learning_events_date_idx ON agent_learning_events(run_date DESC, created_at DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS agent_skill_approval_audit (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor text NOT NULL, action text NOT NULL, report_date date NOT NULL,
    applied_count integer NOT NULL, details jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS agent_skill_report_seed_control (id integer PRIMARY KEY CHECK (id=1), seeded_at timestamptz NOT NULL DEFAULT now())`;
  const [existingReports] = await sql`SELECT COUNT(*)::int AS total FROM agent_skill_reports`;
  const [seedMarker] = await sql`INSERT INTO agent_skill_report_seed_control(id) VALUES (1) ON CONFLICT DO NOTHING RETURNING id`;
  if (seedMarker && Number(existingReports?.total || 0) === 0) for (const item of SEED) {
    await sql`INSERT INTO agent_skill_reports
      (report_date,agent_slug,agent_name,skill_name,version,learning_status,artifact_status,storage_status,test_status,approval_status,application_status,summary,artifact_content,sources)
      VALUES (${SEED_DATE},${item[0]},${item[1]},${item[2]},${item[3]},
        'prepared','created','stored_as_draft','not_tested',
        'draft_only_no_change_requested',
        'not_applied',${item[4]},${item[5]},${JSON.stringify([item[6]])}::jsonb)
      ON CONFLICT (report_date,agent_slug,version) DO NOTHING`;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!authorized(req)) return res.status(401).json({ error: "Owner authorization required" });
  // Preview is read-only and never writes to a possibly shared Neon database.
  if (!LIVE) {
    if (req.method === "POST") return res.status(409).json({ error: "Persetujuan hanya dapat dijalankan di Production." });
    if (req.method !== "GET") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "Method not allowed" }); }
    const reports = SEED.map((item, index) => ({
      id: "preview-" + (index + 1), report_date: SEED_DATE, agent_slug: item[0],
      agent_name: item[1], skill_name: item[2], version: item[3],
      learning_status: "prepared", artifact_status: "created",
      storage_status: "preview_seed_only", test_status: "not_tested",
      approval_status: "draft_only_no_change_requested",
      application_status: "not_applied", summary: item[4], artifact_content: item[5],
      sources: [item[6]], created_at: SEED_DATE + "T00:00:00.000Z"
    }));
    return res.status(200).json({
      reports, dates: [SEED_DATE],
      counts: { total: 13, learned: 0, artifacts: 13, operationally_tested: 0, approved: 0, applied: 0 }, memory: [],
      generatedAt: new Date().toISOString(), preview: true
    });
  }
  if (!process.env.DATABASE_URL) return res.status(503).json({ error: "Neon DATABASE_URL is not configured" });
  try {
    const sql = neon(process.env.DATABASE_URL);
    await ensureSchema(sql);
    if (req.method === "POST") {
      if (!sameOrigin(req)) return res.status(403).json({ error: "Permintaan harus berasal dari situs NUSATEK." });
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      if (body.action === "delete_skill_report" || body.action === "delete_skill_reports_by_date") {
        return res.status(409).json({ error: "Arsip skill dikunci permanen. Upgrade membuat versi baru dan tidak boleh menghapus versi atau riwayat lama." });
        return res.status(409).json({ error: "Arsip skill bersifat permanen. Upgrade membuat versi baru; versi lama dan riwayat tim tidak dapat dihapus." });
        if (body.confirm !== "DELETE_SKILL_REPORTS") return res.status(400).json({ error: "Konfirmasi penghapusan tidak valid." });
        let removed;
        if (body.action === "delete_skill_report") {
          const id = String(body.id || "");
          if (!/^\d+$/.test(id)) return res.status(400).json({ error: "ID laporan tidak valid." });
          removed = await sql`DELETE FROM agent_skill_reports WHERE id=${id} RETURNING id,report_date,agent_slug,agent_name,version,application_status`;
        } else {
          const date = String(body.report_date || "");
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: "Tanggal laporan tidak valid." });
          removed = await sql`DELETE FROM agent_skill_reports WHERE report_date=${date} RETURNING id,report_date,agent_slug,agent_name,version,application_status`;
        }
        if (!removed.length) return res.status(404).json({ error: "Laporan tidak ditemukan atau sudah dihapus." });
        const reportDate = toDateOnly(removed[0].report_date);
        await sql`INSERT INTO agent_skill_approval_audit(actor,action,report_date,applied_count,details) VALUES ('owner',${body.action},${reportDate},${removed.length},${JSON.stringify(removed.map(x => ({id:x.id,agent_slug:x.agent_slug,agent_name:x.agent_name,version:x.version,application_status:x.application_status})))}::jsonb)`;
        return res.status(200).json({ success: true, deleted: removed.length, reportDate, message: removed.length === 1 ? "Laporan agen dihapus permanen." : removed.length + " laporan agen dihapus permanen." });
      }
      if (body.action === "save_run_to_memory") {
        if (body.confirm !== "SAVE_RUN_TO_AGENT_MEMORY") return res.status(400).json({ error: "Konfirmasi penyimpanan memori tidak valid." });
        const runId = String(body.runId || "");
        if (!/^\d+$/.test(runId)) return res.status(400).json({ error: "runId tidak valid." });
        const [run] = await sql`SELECT r.id,r.instruction,r.status,a.status AS audit_status FROM director_runs r LEFT JOIN director_run_audits a ON a.run_id=r.id WHERE r.id=${runId}`;
        if (!run) return res.status(404).json({ error: "Run AI Director tidak ditemukan." });
        if (run.status !== "completed" || run.audit_status !== "passed") return res.status(409).json({ error: "Hasil belum boleh disimpan ke memori: run harus selesai dan AI Auditor harus memberi keputusan passed. Persetujuan Owner saja tidak menggantikan audit." });
        const steps = await sql`SELECT s.agent_slug,a.name AS agent_name,s.result FROM director_run_steps s
          JOIN agent_registry a ON a.slug=s.agent_slug
          WHERE s.run_id=${runId} AND s.status='completed' AND COALESCE(s.result,'')<>'' ORDER BY s.id`;
        const usable = steps.filter(x => REQUIRED_SKILL_AGENTS.includes(x.agent_slug));
        if (!usable.length) return res.status(409).json({ error: "Run ini belum memiliki hasil agen yang selesai untuk disimpan." });
        const date = makassarDate();
        const version = "RUN" + runId + "-v1";
        const saved = [];
        for (const step of usable) {
          const agentName = step.agent_name || step.agent_slug;
          const skillName = agentName + " — Pembelajaran Run #" + runId;
          const content = ("Sumber: hasil kerja agen pada AI Director Run #" + runId + ". Instruksi Owner: " + String(run.instruction || "").slice(0, 400) +
            "\n\nHasil agen (disimpan atas persetujuan Owner sebagai bahan rujukan, bukan data terverifikasi):\n" + String(step.result)).slice(0, 5000);
          const summary = String(step.result).replace(/\s+/g, " ").slice(0, 900);
          const updated = await sql`UPDATE agent_skill_reports SET skill_name=${skillName},learning_status='completed',artifact_status='created',
            storage_status='stored_as_draft',test_status='not_tested',approval_status='pending_owner_approval',application_status='not_applied',
            summary=${summary},artifact_content=${content},updated_at=now()
            WHERE agent_slug=${step.agent_slug} AND version=${version} RETURNING id`;
          if (!updated.length) {
            await sql`INSERT INTO agent_skill_reports(report_date,agent_slug,agent_name,skill_name,version,learning_status,artifact_status,storage_status,test_status,approval_status,application_status,summary,artifact_content,sources)
              VALUES (${date},${step.agent_slug},${agentName},${skillName},${version},'completed','created','stored_as_draft','not_tested','pending_owner_approval','not_applied',${summary},${content},'[]'::jsonb)`;
          }
          saved.push({ agent_slug: step.agent_slug, version });
        }
        await sql`INSERT INTO agent_skill_approval_audit(actor,action,report_date,applied_count,details) VALUES ('owner','save_run_to_memory',${date},${saved.length},${JSON.stringify(saved)}::jsonb)`;
        return res.status(200).json({ success: true, saved: saved.length, version, message: saved.length + " agen: artefak Run #" + runId + " disimpan sebagai DRAF. Belum aktif di runtime; wajib diuji dan disetujui Owner terlebih dahulu." });
      }
      if (body.action === "test_skill") {
        const id = String(body.id || "");
        if (!/^\d+$/.test(id)) return res.status(400).json({ error: "ID laporan tidak valid." });
        const [row] = await sql`SELECT id,agent_slug,agent_name,skill_name,version,artifact_content FROM agent_skill_reports WHERE id=${id}`;
        if (!row || !String(row.artifact_content || "").trim()) return res.status(404).json({ error: "Artefak skill tidak ditemukan." });
        const hash = createHash("sha256").update(String(row.artifact_content)).digest("hex");
        let evidence = { mode: "model_generated_simulation", overall: "failed", cases: [], artifactHash: hash };
        try {
          const prompt = 'Anda AI Auditor. Buat tepat 3 SIMULASI penalaran skenario konkret berdasarkan artefak skill. Anda tidak menjalankan kode, build, API, atau sistem eksternal. Beri scenario, input, actions (langkah simulasi), expected, observed (hasil simulasi), dan verdict passed/failed. Balas JSON valid: {"cases":[{"scenario":"...","input":"...","actions":"...","expected":"...","observed":"...","verdict":"passed|failed"}],"overall":"passed|failed"}.'; 
          const raw = await modelCall(prompt, "Agen: "+row.agent_name+"; Skill: "+row.skill_name+" "+row.version+"\\nArtefak:\\n"+String(row.artifact_content).slice(0,10000)+"\\nSimulasikan tiga kasus; jangan mengklaim eksekusi nyata.", 1200);
          const parsed = JSON.parse(String(raw).replace(/^```(?:json)?/i,"").replace(/```$/,"").trim());
          const cases = Array.isArray(parsed.cases) ? parsed.cases : [];
          const valid = cases.length===3 && cases.every(c=>c && c.scenario && c.input && c.actions && c.expected && c.observed && (c.verdict==="passed" || c.verdict==="failed"));
          const passed = valid && parsed.overall==="passed" && cases.every(c=>c.verdict==="passed");
          evidence = { mode: "model_generated_simulation", overall: passed ? "simulated_passed_not_executed" : "simulated_failed", cases, artifactHash: hash, generatedAt: new Date().toISOString(), evaluator: "AI Auditor reasoning simulation", executionVerified: false };
        } catch (error) { evidence.error = String(error?.message || error).slice(0,300); evidence.generatedAt = new Date().toISOString(); }
        // A reasoning simulation is not an operational test and cannot unlock Owner approval.
        const status = evidence.overall === "simulated_failed" || evidence.overall === "failed" ? "failed" : "not_tested";
        await sql`UPDATE agent_skill_reports SET test_status=${status},artifact_hash=${hash},test_evidence=${JSON.stringify(evidence)}::jsonb,updated_at=now() WHERE id=${id}`;
        await sql`INSERT INTO agent_skill_version_history(agent_slug,agent_name,skill_name,version,artifact_hash,artifact_content,test_status,test_evidence)
          VALUES (${row.agent_slug},${row.agent_name},${row.skill_name},${row.version},${hash},${row.artifact_content},${status},${JSON.stringify(evidence)}::jsonb)
          ON CONFLICT(agent_slug,version) DO NOTHING`;
        const eventType = "skill_simulation_" + status;
        await sql`INSERT INTO agent_skill_version_events(agent_slug,version,event_type,actor,evidence) VALUES (${row.agent_slug},${row.version},${eventType},${"owner"},${JSON.stringify(evidence)}::jsonb)`;
        return res.status(200).json({ success: true, test_status: status, evidence, message: status==="not_tested" ? "Simulasi AI selesai, tetapi belum merupakan pengujian operasional. Persetujuan dan penerapan tetap terkunci sampai ada bukti uji nyata." : "Simulasi menemukan kegagalan. Perbaiki dengan versi baru; versi lama tetap tersimpan." });
      }
      if (body.action === "approve_apply_skill") {
        if (body.confirm !== "APPROVE_ONE_SKILL") return res.status(400).json({ error: "Konfirmasi persetujuan tidak valid." });
        const id = String(body.id || "");
        if (!/^\d+$/.test(id)) return res.status(400).json({ error: "ID laporan tidak valid." });
        const [row] = await sql`SELECT id,report_date,agent_slug,agent_name,skill_name,version,artifact_content,learning_status,artifact_status,storage_status,test_status
          FROM agent_skill_reports WHERE id=${id}`;
        if (!row) return res.status(404).json({ error: "Laporan tidak ditemukan." });
        if (row.learning_status !== "completed" || row.artifact_status !== "created" || row.test_status !== "passed" || !String(row.artifact_content || "").trim()) {
          return res.status(409).json({ error: "Artefak belum lengkap atau belum lulus uji otomatis, tidak dapat diterapkan." });
        }
        const reportDate = toDateOnly(row.report_date);
        await sql`UPDATE agent_skill_reports SET approval_status='approved_by_owner',application_status='applied_to_agent_runtime',updated_at=now() WHERE id=${id}`;
        await upsertApplied(sql, row, reportDate);
        await sql`INSERT INTO agent_skill_approval_audit(actor,action,report_date,applied_count,details) VALUES ('owner','approve_apply_skill',${reportDate},1,${JSON.stringify([{id:row.id,agent_slug:row.agent_slug,version:row.version}])}::jsonb)`;
        return res.status(200).json({ success: true, message: "Skill " + row.agent_name + " disimpan ke memori agen." });
      }
      if (body.action === "revoke_memory") {
        if (body.confirm !== "REVOKE_AGENT_MEMORY") return res.status(400).json({ error: "Konfirmasi pencabutan tidak valid." });
        const id = String(body.id || "");
        if (!/^\d+$/.test(id)) return res.status(400).json({ error: "ID memori tidak valid." });
        const removed = await sql`UPDATE agent_applied_skills SET is_active=false,revoked_at=now(),updated_at=now() WHERE id=${id} AND is_active=true RETURNING agent_slug,version,skill_name`;
        if (!removed.length) return res.status(404).json({ error: "Memori tidak ditemukan atau sudah dicabut." });
        await sql`UPDATE agent_skill_reports SET approval_status='revoked_by_owner',application_status='not_applied',updated_at=now() WHERE agent_slug=${removed[0].agent_slug} AND version=${removed[0].version}`;
        await sql`INSERT INTO agent_skill_approval_audit(actor,action,report_date,applied_count,details) VALUES ('owner','revoke_memory',${makassarDate()},1,${JSON.stringify(removed)}::jsonb)`;
        return res.status(200).json({ success: true, message: "Memori dinonaktifkan dari konteks aktif; artefak dan riwayat versi tetap tersimpan permanen." });
      }
      if (body.action !== "approve_apply_skill_pack" || body.confirm !== "APPROVE_ALL_SKILLS") {
        return res.status(400).json({ error: "Konfirmasi persetujuan tidak valid." });
      }
      const [ready] = await sql`SELECT report_date, COUNT(*)::int AS total,
          COUNT(DISTINCT agent_slug)::int AS unique_agents,
          COUNT(*) FILTER (WHERE storage_status='stored_as_draft')::int AS stored_artifacts,
          COUNT(*) FILTER (WHERE test_status='passed')::int AS passed_tests,
          array_agg(DISTINCT agent_slug) AS agent_slugs
        FROM agent_skill_reports
        WHERE report_date=(SELECT MAX(report_date) FROM agent_skill_reports)
          AND learning_status='completed' AND artifact_status='created'
          AND storage_status='stored_as_draft' AND test_status='passed'
        GROUP BY report_date`;
      const actualAgents = new Set((ready?.agent_slugs || []).map(String));
      const rosterMatches = REQUIRED_SKILL_AGENTS.every(slug => actualAgents.has(slug)) &&
        actualAgents.size === REQUIRED_SKILL_AGENTS.length;
      if (!ready || ready.total !== REQUIRED_SKILL_AGENTS.length ||
          ready.unique_agents !== REQUIRED_SKILL_AGENTS.length ||
          ready.stored_artifacts !== REQUIRED_SKILL_AGENTS.length ||
          ready.passed_tests !== REQUIRED_SKILL_AGENTS.length || !rosterMatches) {
        return res.status(409).json({ error: "Paket skill belum memenuhi seluruh gate: 13 agen harus selesai belajar, artefak tersimpan, dan seluruh 13 tes berstatus passed. Tidak ada skill yang diterapkan." });
      }
      const changed = await sql`UPDATE agent_skill_reports SET
          approval_status='approved_by_owner', application_status='applied_to_agent_runtime', updated_at=now()
        WHERE report_date=${toDateOnly(ready.report_date)} AND learning_status='completed' AND artifact_status='created'
        RETURNING id,agent_slug,version`;
      // Persist approved skill content separately before reports can be removed.
      await sql`INSERT INTO agent_applied_skills(agent_slug,agent_name,skill_name,version,artifact_content,source_report_date,approved_at,updated_at)
        SELECT agent_slug,agent_name,skill_name,version,artifact_content,report_date,now(),now()
        FROM agent_skill_reports WHERE report_date=${toDateOnly(ready.report_date)}
          AND approval_status='approved_by_owner' AND application_status='applied_to_agent_runtime'
        ON CONFLICT(agent_slug,version) DO UPDATE SET agent_name=EXCLUDED.agent_name,skill_name=EXCLUDED.skill_name,
          artifact_content=EXCLUDED.artifact_content,source_report_date=EXCLUDED.source_report_date,approved_at=EXCLUDED.approved_at,updated_at=now()`;
      await sql`INSERT INTO agent_skill_approval_audit(actor,action,report_date,applied_count,details)
        VALUES ('owner','approve_apply_skill_pack',${toDateOnly(ready.report_date)},${changed.length},${JSON.stringify(changed)}::jsonb)`;
      return res.status(200).json({ success: true, approved: changed.length, reportDate: toDateOnly(ready.report_date),
        application: 'applied_to_agent_runtime', message: '13 skill disetujui dan diaktifkan untuk tugas AI Director berikutnya.' });
    }
    if (req.method !== "GET") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ error: "Method not allowed" }); }
    const reports = await sql`SELECT id,report_date,agent_slug,agent_name,skill_name,version,
      learning_status,artifact_status,storage_status,test_status,approval_status,application_status,
      summary,artifact_content,sources,created_at,updated_at
      FROM agent_skill_reports ORDER BY report_date DESC, agent_name ASC LIMIT 240`;
    const dates = await sql`SELECT DISTINCT report_date FROM agent_skill_reports ORDER BY report_date DESC LIMIT 30`;
    const [counts] = await sql`SELECT COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE learning_status='completed')::int AS learned,
      COUNT(*) FILTER (WHERE artifact_status='created')::int AS artifacts,
      COUNT(*) FILTER (WHERE test_status IN ('passed','failed'))::int AS operationally_tested,
      COUNT(*) FILTER (WHERE approval_status LIKE 'approved%')::int AS approved,
      COUNT(*) FILTER (WHERE application_status IN ('applied','applied_to_agent_runtime'))::int AS applied
      FROM agent_skill_reports`;
    const learningRuns = await sql`SELECT run_date,status,total_agents,completed_agents,failed_agents,started_at,completed_at,error
      FROM agent_learning_runs ORDER BY run_date DESC LIMIT 14`;
    const memory = await sql`SELECT id,agent_slug,agent_name,skill_name,version,approved_at,char_length(artifact_content)::int AS chars
      FROM agent_applied_skills ORDER BY agent_name ASC, approved_at DESC LIMIT 300`;
    return res.status(200).json({ reports, memory, dates: dates.map(x => toDateOnly(x.report_date)), counts,
      learningRuns: learningRuns.map(x => ({...x,run_date:toDateOnly(x.run_date)})), generatedAt: new Date().toISOString() });
  } catch (error) {
    console.error("NUSATEK skill reports error", error?.message || "unknown");
    return res.status(500).json({ error: "Gagal memuat Skill Team Report. Periksa koneksi Neon dan log server." });
  }
}
