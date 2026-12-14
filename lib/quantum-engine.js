/**
 * NUSATEK 77 Quantum Intelligence Engine v3.1
 * Deterministic evidence-aware quality gates.
 *
 * Important distinction:
 * - content quality is not the same as external research verification;
 * - a test case written by an LLM is not an executed test;
 * - scenario narratives are hypotheses, not predictions or actions.
 */
export const QUANTUM_ENGINE_INFO = Object.freeze({
  name: "NUSATEK 77 Quantum Intelligence Engine",
  version: "3.1.0",
  runtime: "AI Director + deterministic quality/evidence gates",
  hardware: "classical CPU; no quantum hardware required",
  ownerApprovalRequired: true,
  executionEvidenceRequiredForScenarioPass: true
});

const MIN_CHARS = 350;
const MIN_WORDS = 48;
const SECTION_PATTERNS = [
  /ringkasan|tujuan|objective/i,
  /temuan|fakta|evidence|bukti/i,
  /analisis|analysis|akar masalah/i,
  /langkah|prosedur|sop|workflow|rencana aksi/i,
  /risiko|risk|kontrol|mitigasi/i,
  /metrik|kpi|formula|indikator/i,
  /test case|uji kasus|expected result|kriteria lulus/i,
  /data yang dibutuhkan|prasyarat|keterbatasan|asumsi/i
];
const ACTION_PATTERNS = [
  /checklist|daftar periksa/i,
  /template|format siap pakai/i,
  /sop|prosedur langkah/i,
  /formula|rumus|query sql|pseudocode|kode/i,
  /test case|expected result|kriteria lulus/i,
  /pemilik tindakan|penanggung jawab|raci/i,
  /sla|kpi|metrik/i
];

function text(value) { return typeof value === "string" ? value.trim() : ""; }
function unique(values) { return [...new Set(values)]; }
function safeUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" && !url.username && !url.password ? url.toString() : "";
  } catch { return ""; }
}
function domainOf(value) {
  try { return new URL(value).hostname.toLowerCase().replace(/^www\./, ""); }
  catch { return ""; }
}
function executionProof(value) {
  if (!value || typeof value !== "object") return false;
  const kind = text(value.kind);
  const verified = value.verified === true;
  const hasObserved = text(value.observed).length > 0 || text(value.artifactSha256).length === 64;
  const exitOk = value.exitCode === 0 || value.status === "passed";
  const hasLocator = text(value.logUrl) || text(value.artifactUrl) || text(value.testRunId);
  return verified && exitOk && hasObserved && hasLocator && !!kind;
}

export function assessAgentResult(input = {}) {
  const answer = text(input.result ?? input.answer);
  const status = input.status || "completed";
  const slug = text(input.agentSlug || input.agent_slug);
  const words = answer.split(/\s+/).filter(Boolean);
  const reasons = [];
  const sections = SECTION_PATTERNS.filter(pattern => pattern.test(answer)).length;
  const actions = ACTION_PATTERNS.filter(pattern => pattern.test(answer)).length;
  const empty = answer.length < MIN_CHARS || words.length < MIN_WORDS;

  if (empty) reasons.push(`Hasil belum substantif (minimal ${MIN_CHARS} karakter dan ${MIN_WORDS} kata).`);
  if (status !== "completed") reasons.push("Status agen bukan completed.");
  if (/^(maaf|tidak dapat|saya tidak bisa|belum bisa)[^\n]{0,220}$/i.test(answer))
    reasons.push("Jawaban hanya berupa penolakan tanpa deliverable alternatif.");
  if (/\b(hasil nihil|tidak ada hasil|nihil)\b/i.test(answer) &&
      !/(alternatif|langkah|template|checklist|data yang dibutuhkan|asumsi|rencana pemulihan)/i.test(answer))
    reasons.push("Jawaban terdeteksi nihil tanpa alternatif operasional.");
  if (sections < 4) reasons.push("Struktur laporan kurang lengkap; minimal empat unsur kerja harus terdeteksi.");
  if (actions < 2) reasons.push("Deliverable belum cukup operasional; minimal dua artefak/alat kerja harus terdeteksi.");

  const hasEvidenceLanguage = /\[S\d+\]|https:\/\/|sumber internal|dokumen owner|data terlampir/i.test(answer);
  const hasExplicitLimits = /asumsi|belum tersedia|keterbatasan|data yang dibutuhkan/i.test(answer);
  const proof = executionProof(input.executionEvidence);
  let score = 0;
  score += Math.min(30, Math.round(Math.min(answer.length, 1800) / 60));
  score += Math.min(20, sections * 3);
  score += Math.min(20, actions * 5);
  score += hasEvidenceLanguage ? 10 : 0;
  score += hasExplicitLimits ? 10 : 0;
  score += proof ? 10 : 0;
  score = Math.min(100, score);
  // Without independently verifiable execution evidence, never display a perfect score.
  if (!proof) score = Math.min(score, 89);

  const passed = !empty && status === "completed" && sections >= 4 && actions >= 2 &&
    !(/\b(hasil nihil|tidak ada hasil|nihil)\b/i.test(answer) &&
      !/(alternatif|langkah|template|checklist|data yang dibutuhkan|asumsi|rencana pemulihan)/i.test(answer));

  return {
    passed, score, reasons, characterCount: answer.length, wordCount: words.length,
    sectionCount: sections, actionArtifactCount: actions, hasEvidenceLanguage,
    executionVerified: proof, executionEvidence: proof ? input.executionEvidence : null,
    agentSlug: slug || null
  };
}

export function evaluateAgentResults(rows = [], sourceRows = [], options = {}) {
  const sources = sourceRows.map(source => ({
    ...source, url: safeUrl(source.url)
  })).filter(source => source.url);
  const sourceUrls = new Set(sources.map(source => source.url));
  const sourceDomains = unique(sources.map(source => domainOf(source.url)).filter(Boolean));
  const sourceDates = sources.filter(source => !!(source.published_at || source.publishedAt)).length;
  const agents = rows.map(row => {
    const result = text(row.result);
    const quality = assessAgentResult({
      status: row.status, result, agentSlug: row.agent_slug,
      executionEvidence: row.execution_evidence
    });
    const cited = [
      ...sources.filter(source => result.includes(source.url)).map(source => source.url),
      ...[...result.matchAll(/\[S(\d+)\]/g)]
        .map(match => sources[Number(match[1]) - 1]?.url).filter(Boolean)
    ];
    const sourceRefs = unique(cited.filter(url => sourceUrls.has(url)));
    const isResearcher = row.agent_slug === "researcher";
    const researchReasons = [];
    if (isResearcher) {
      if (sources.length < 5) researchReasons.push(`Sumber yang berhasil dibaca ${sources.length}/5; minimal lima.`);
      if (sourceDomains.length < 5) researchReasons.push(`Domain independen ${sourceDomains.length}/5; minimal lima.`);
      if (sourceRefs.length < 3) researchReasons.push(`Sumber yang benar-benar dirujuk di hasil ${sourceRefs.length}/3; minimal tiga.`);
      if (sourceDates < 3) researchReasons.push(`Sumber dengan tanggal publikasi ${sourceDates}/3; minimal tiga.`);
    }
    const passed = quality.passed && researchReasons.length === 0;
    return {
      agentSlug: row.agent_slug, agentName: row.agent_name || row.agent_slug,
      status: row.status, ...quality, passed, evidenceCount: sourceRefs.length,
      sourceRefs, researchReasons
    };
  });
  const passed = agents.filter(agent => agent.passed).length;
  const executionVerifiedCount = agents.filter(agent => agent.executionVerified).length;
  const evidenceLinkedAgents = agents.filter(agent => agent.evidenceCount > 0).length;
  const averageScore = agents.length
    ? Math.round(agents.reduce((sum, agent) => sum + agent.score, 0) / agents.length) : 0;
  const researchGate = {
    sourceCount: sources.length, uniqueDomains: sourceDomains.length,
    datedSources: sourceDates,
    passed: !agents.some(agent => agent.agentSlug === "researcher" && agent.researchReasons.length)
  };
  return {
    total: agents.length, passed, failed: agents.length - passed,
    evidenceLinkedAgents, executionVerifiedCount,
    executionUnverifiedCount: agents.length - executionVerifiedCount,
    averageScore, researchGate, agents,
    status: passed === agents.length && executionVerifiedCount === agents.length
      ? "passed" : passed === agents.length ? "quality_passed_execution_unverified" : "needs_revision"
  };
}

export function validateAndRankScenarios(payload, allowed = {}) {
  const allowedAgents = new Set(allowed.agentSlugs || []);
  const allowedSources = new Set((allowed.sourceUrls || []).map(safeUrl).filter(Boolean));
  const verifiedAgents = new Set(allowed.executionVerifiedAgentSlugs || []);
  const executionProofs = Array.isArray(allowed.executionProofs) ? allowed.executionProofs : [];
  const proofByAgent = new Map(executionProofs
    .filter(proof => executionProof(proof))
    .map(proof => [proof.agentSlug, proof]));
  const expected = ["best", "worst", "realistic"];
  const input = Array.isArray(payload?.scenarios) ? payload.scenarios : [];
  const byKind = new Map(input.map(item => [item?.kind, item]));
  const scenarios = expected.map(kind => {
    const item = byKind.get(kind) || {};
    const evidenceAgentSlugs = unique((Array.isArray(item.evidenceAgentSlugs) ? item.evidenceAgentSlugs : [])
      .filter(slug => allowedAgents.has(slug)));
    const sourceUrls = unique((Array.isArray(item.sourceUrls) ? item.sourceUrls : [])
      .map(safeUrl).filter(url => allowedSources.has(url)));
    const assumptions = Array.isArray(item.assumptions) ? item.assumptions.filter(value => text(value)) : [];
    const risks = Array.isArray(item.risks) ? item.risks.filter(value => text(value)) : [];
    const mitigations = Array.isArray(item.mitigations) ? item.mitigations.filter(value => text(value)) : [];
    const missing = [];
    if (!text(item.title)) missing.push("judul");
    if (!text(item.outcome)) missing.push("hasil skenario");
    if (!text(item.trigger)) missing.push("pemicu");
    if (!assumptions.length) missing.push("asumsi");
    if (!risks.length) missing.push("risiko");
    if (!mitigations.length) missing.push("mitigasi");
    if (!evidenceAgentSlugs.length) missing.push("referensi hasil agen yang lolos gerbang kualitas");
    const executionLinked = evidenceAgentSlugs.some(slug => verifiedAgents.has(slug) && proofByAgent.has(slug));
    if (!executionLinked) missing.push("bukti eksekusi independen agen (log/artefak/test run)");
    if (sourceUrls.length === 0) missing.push("sumber run yang benar-benar dibaca atau alasan eksplisit tanpa sumber");
    const evidenceScore = Math.min(evidenceAgentSlugs.length, 4) * 12 +
      Math.min(sourceUrls.length, 4) * 10 + (executionLinked ? 20 : 0);
    const completeness = (assumptions.length ? 10 : 0) + (risks.length ? 10 : 0) +
      (mitigations.length ? 10 : 0) + (text(item.trigger) ? 5 : 0) + (text(item.outcome) ? 10 : 0);
    const scenarioFit = kind === "realistic" ? 15 : 8;
    const passed = missing.length === 0;
    return {
      kind, title: text(item.title), outcome: text(item.outcome), trigger: text(item.trigger),
      assumptions, risks, mitigations, evidenceAgentSlugs, sourceUrls,
      executionLinked,
      quality: { passed, missing, evidenceCount: evidenceAgentSlugs.length + sourceUrls.length },
      rankingScore: passed ? evidenceScore + completeness + scenarioFit : 0
    };
  });
  const ranked = scenarios.sort((a, b) => b.rankingScore - a.rankingScore);
  const selected = ranked.find(item => item.quality.passed) || null;
  return {
    status: selected && scenarios.every(item => item.quality.passed) ? "passed" : "needs_review",
    scenarios: ranked, selected,
    note: selected
      ? "Skenario lolos karena memiliki referensi agen, sumber run yang sah, dan bukti eksekusi independen."
      : "Simulasi tetap hipotesis. Belum ada skenario yang boleh dinyatakan tervalidasi tanpa bukti eksekusi independen dan sumber yang sah."
  };
}
