import { neon } from "@neondatabase/serverless";
import { authorized, sameOrigin } from "../lib/owner-auth.js";

const SEED_DATE = "2026-12-12";
const SEED = [
  ["executive-analyst","Executive Analyst","Decision Brief & Scenario Review","EA-DECISION-v1.0","Decision brief berbasis bukti, minimal dua opsi, skenario terbaik/dasar/terburuk, risiko, tingkat keyakinan, dan keputusan Owner.","Template decision brief: keputusan; fakta terverifikasi dan sumber; asumsi; opsi beserta biaya/manfaat/risiko; skenario dan pemicu; rekomendasi; persetujuan yang diperlukan.","https://www.ifrs.org/supporting-implementation/supporting-materials-by-ifrs-standards/management-commentary/"],
  ["researcher","Researcher","Evidence Synthesis & Source Quality","RES-EVIDENCE-v1.0","SOP riset dengan protokol pencarian, kriteria inklusi/eksklusi, tabel klaim-bukti, konflik sumber, dan tingkat keyakinan.","SOP: rumuskan pertanyaan; cari sumber independen; catat tanggal; tetapkan kriteria; petakan klaim ke bukti; tandai konflik; simpulkan tanpa melebih-lebihkan.","https://link.springer.com/article/10.3758/s13428-026-02961-x"],
  ["business-analyst","Business Analyst","Requirement Traceability & Acceptance Criteria","BA-TRACE-v1.0","Matriks kebutuhan Owner yang terhubung ke desain, acceptance criteria, test case, status, dan bukti.","Matriks: REQ-ID; kebutuhan; alasan bisnis; prioritas; desain; acceptance criteria Given/When/Then; test case; status; bukti.","https://www.iiba.org/knowledgehub/the-business-analysis-standard/4-implementing-business-analysis/4-4-understanding-requirements-and-designs/"],
  ["finance","Finance","Cash Flow & Forecast Control","FIN-CASH-v1.0","Checklist arus kas dan rolling forecast 13 minggu dengan klasifikasi operasi/investasi/pendanaan, asumsi, skenario, dan rekonsiliasi.","Checklist: saldo awal; klasifikasi arus kas; tanggal jatuh tempo dan probabilitas; skenario; hitung saldo akhir; rekonsiliasi; perbarui forecast mingguan.","https://www.ifrs.org/issued-standards/list-of-standards/ias-7-statement-of-cash-flows/"],
  ["developer","Developer","Secure Delivery & Test Gate","DEV-DELIVERY-v1.0","Release checklist untuk branch, test, lint/build, dependency dan secret scan, otorisasi, preview, persetujuan Owner, serta rollback.","Gate rilis: requirement dan test; branch terpisah; unit/integration test; lint/build; secret/dependency scan; auth dan isolasi; preview; persetujuan Owner; smoke test dan rollback.","https://asvs.owasp.org/"],
  ["marketing","Marketing","Evidence-Led Content & Conversion Measurement","MKT-CONTENT-v1.0","Content/campaign brief berbasis kebutuhan audiens, bukti orisinal, CTA, event konversi, sumber traffic, target, dan hasil.","Brief: persona; masalah; intent; nilai; bukti; format; CTA; event konversi; sumber/medium; target; hasil; checklist people-first.","https://developers.google.com/search/docs/fundamentals/creating-helpful-content"],
  ["sales","Sales","Qualification, Stage Evidence & Forecast Hygiene","SALES-PIPELINE-v1.0","Stage-exit checklist dengan bukti pelanggan, next step bertanggal, pemilik, dan forecast pipeline.","Checklist: lead; qualified; solution fit; decision; commit; closed. Pantau nilai pipeline, conversion, umur peluang, win rate, forecast vs actual, dan alasan lost.","https://www.salesforce.com/en-us/wp-content/uploads/sites/4/documents/PDF/sales-pipe-and-forecasts-ebook.pdf"],
  ["operations","Operations","Incident Command, Runbook & Learning Loop","OPS-INCIDENT-v1.0","Runbook insiden dengan Incident Lead, severity, komunikasi, mitigasi, pemulihan, postmortem, dan action item.","Runbook: catat gejala/dampak; tetapkan severity dan lead; bekukan perubahan berisiko; tetapkan peran; mitigasi/rollback; verifikasi; postmortem; action item.","https://sre.google/resources/practices-and-processes/incident-management-guide/"],
  ["data-manager","Data Manager","Data Governance, Minimisation & Quality","DATA-GOV-v1.0","Data register dengan owner, tujuan, klasifikasi, sumber, akses, retensi, lineage, dan aturan kualitas.","Register: dataset; owner; tujuan; dasar pemrosesan; field sensitif; sumber; klasifikasi; akses; retensi; lineage; completeness, validity, uniqueness, consistency, timeliness, accuracy.","https://www.edpb.europa.eu/system/files_en?file=2026-11%2Fedpb-guidelines-at-a-glance-gdpr-data-protection-design-default_en.pdf"],
  ["auditor","Auditor","Risk-Based Audit & Evidence Trail","AUDIT-RISK-v1.0","Audit workpaper berbasis risiko dengan tujuan kontrol, populasi/sampel, bukti, uji desain/operasi, temuan, severity, dan tindak lanjut.","Workpaper: risiko; tujuan kontrol; kontrol; pemilik; frekuensi; populasi; sampel; bukti; design test; operating test; temuan; severity; rekomendasi; owner; due date.","https://www.theiia.org/en/standards/"],
  ["security","Security","Risk Governance & Application Verification","SEC-CSF-ASVS-v1.0","Security review checklist NIST CSF 2.0 (Govern, Identify, Protect, Detect, Respond, Recover) dan OWASP ASVS.","Checklist: owner risiko; aset/ancaman; least privilege, MFA, isolasi tenant, validasi, secret management; logging/alert; incident response; backup/restore; verifikasi ASVS.","https://www.nist.gov/cyberframework"],
  ["agent-coordinator","Agent Coordinator","Agent Evaluation, Trace & Routing","AGENT-EVAL-v1.0","Agent scorecard untuk task success, groundedness, policy compliance, tool trajectory, latency, biaya, retry, error, dan human review.","Scorecard: task_id; role; input; expected outcome; final result; tool trajectory; success; groundedness; policy compliance; latency; token/cost; retry; error; human review.","https://docs.cloud.google.com/gemini-enterprise-agent-platform/optimize/evaluation/agent-evaluation"],
  ["android-app-builder","Android App Builder","Android App Delivery: APK/AAB Build & QA Handoff","ANDROID-BUILD-v1.0","SOP membangun aplikasi Android dari kebutuhan Owner: spesifikasi dan UI, koordinasi source code dengan Developer, pemilihan pendekatan native atau wrapper website, build APK untuk instalasi dan AAB untuk Google Play, pemeriksaan log, signing, kompatibilitas, keamanan, serta serah-terima QA. Build dinyatakan selesai hanya jika artefak benar-benar tersedia.","Alur: (1) Owner memberi perintah dan target perangkat; (2) AI Director/Business Analyst menyusun kebutuhan, acceptance criteria, dan rancangan UI; (3) AI Developer membuat serta meninjau source code; (4) AI Android App Builder menyiapkan proyek Android, SDK/dependency, konfigurasi package/version, permission, ikon/splash, signing, lalu menjalankan build APK dan AAB pada runner Android; (5) periksa build log, dependency, manifest, permission, ukuran, kompatibilitas, dan instalasi; (6) AI Auditor/QA menjalankan test case fungsional, regresi, keamanan dasar, dan melaporkan defect; (7) jika lulus, serahkan APK yang dapat diunduh Owner dan AAB untuk publikasi. Jika SDK, runner, sertifikat signing, atau akses perangkat tidak tersedia, catat sebagai blocker; jangan membuat klaim build/test sukses tanpa bukti.","https://developer.android.com/build/building-cmdline\nhttps://developer.android.com/studio/publish/app-signing\nhttps://developer.android.com/guide/app-bundle"]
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
        'completed','created','stored_in_skill_registry','desk_review_only',
        ${["developer","data-manager","security","agent-coordinator"].includes(item[0]) ? "awaiting_owner_approval_for_system_change" : "draft_only_no_change_requested"},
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
      learning_status: "completed", artifact_status: "created",
      storage_status: "preview_seed_only", test_status: "desk_review_only",
      approval_status: ["developer","data-manager","security","agent-coordinator"].includes(item[0])
        ? "awaiting_owner_approval_for_system_change" : "draft_only_no_change_requested",
      application_status: "not_applied", summary: item[4], artifact_content: item[5],
      sources: [item[6]], created_at: SEED_DATE + "T00:00:00.000Z"
    }));
    return res.status(200).json({
      reports, dates: [SEED_DATE],
      counts: { total: 13, learned: 13, artifacts: 13, operationally_tested: 0, approved: 0, applied: 0 },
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
      const [ready] = await sql`SELECT report_date, COUNT(*)::int AS total FROM agent_skill_reports
        WHERE report_date=(SELECT MAX(report_date) FROM agent_skill_reports)
          AND learning_status='completed' AND artifact_status='created'
        GROUP BY report_date`;
      if (!ready || ready.total !== 13) return res.status(409).json({ error: "Paket skill terbaru belum lengkap. Diperlukan tepat 13 artefak." });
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
