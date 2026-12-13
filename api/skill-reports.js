import { neon } from "@neondatabase/serverless";
import { authorized, sameOrigin } from "../lib/owner-auth.js";

const SEED_DATE = "2026-12-13";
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
  if (process.env.VERCEL_ENV !== "production") {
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
      counts: { total: 13, learned: 0, artifacts: 13, operationally_tested: 0, approved: 0, applied: 0 },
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
    return res.status(200).json({ reports, dates: dates.map(x => toDateOnly(x.report_date)), counts,
      learningRuns: learningRuns.map(x => ({...x,run_date:toDateOnly(x.run_date)})), generatedAt: new Date().toISOString() });
  } catch (error) {
    console.error("NUSATEK skill reports error", error?.message || "unknown");
    return res.status(500).json({ error: "Gagal memuat Skill Team Report. Periksa koneksi Neon dan log server." });
  }
}
