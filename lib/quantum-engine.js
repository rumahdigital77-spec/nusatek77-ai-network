/**
 * NUSATEK 77 Quantum Intelligence Engine v3
 * Evidence-aware quality gates and scenario ranking for the existing AI Director.
 * Deterministic evaluation only; scenario narratives remain model-generated hypotheses.
 */
export const QUANTUM_ENGINE_INFO = Object.freeze({
  name: "NUSATEK 77 Quantum Intelligence Engine",
  version: "3.1.0",
  runtime: "AI Director + deterministic quality, research, and execution-evidence gates",
  executionEvidenceRequiredForScenarioPass: true,
  hardware: "classical CPU; no quantum hardware required",
  ownerApprovalRequired: true
});

function text(value) { return typeof value === "string" ? value.trim() : ""; }
function unique(values) { return [...new Set(values)]; }
function safeHttps(value) {
  try { const url = new URL(String(value || "")); return url.protocol === "https:" && !url.username && !url.password ? url.toString() : ""; }
  catch { return ""; }
}
function verifiedExecution(proof) {
  return !!proof && typeof proof === "object" && proof.verified === true &&
    !!String(proof.kind || "").trim() && (proof.exitCode === 0 || proof.status === "passed") &&
    (!!String(proof.observed || "").trim() || /^[a-f0-9]{64}$/i.test(String(proof.artifactSha256 || ""))) &&
    !!(String(proof.logUrl || "").trim() || String(proof.artifactUrl || "").trim() || String(proof.testRunId || "").trim());
}

export function assessAgentResult(input = {}) {
  const answer = text(input.result ?? input.answer);
  const status = input.status || "completed";
  const words = answer.split(/\s+/).filter(Boolean);
  const reasons = [];
  const empty = answer.length < 180 || words.length < 24;
  if (empty) reasons.push("Hasil kosong atau belum cukup substantif (minimal 180 karakter dan 24 kata).");
  if (status !== "completed") reasons.push("Status agen bukan completed.");
  if (/^(maaf|tidak dapat|saya tidak bisa|belum bisa)[^\n]{0,180}$/i.test(answer))
    reasons.push("Jawaban hanya berupa penolakan tanpa alternatif kerja.");
  const nihil = /\b(tidak ada hasil|nihil|belum ada informasi)\b/i.test(answer) &&
    !/(alternatif|langkah|template|checklist|data yang dibutuhkan|asumsi)/i.test(answer);
  if (nihil) reasons.push("Jawaban terdeteksi nihil tanpa alternatif operasional.");
  const actionSignals = /(langkah|temuan|analisis|risiko|rekomendasi|checklist|sop|template|metrik|kpi|test case|data yang dibutuhkan|asumsi)/i.test(answer);
  if (!actionSignals) reasons.push("Belum ditemukan unsur kerja operasional yang jelas.");
  const proof = verifiedExecution(input.executionEvidence);
  let score = Math.max(0, Math.min(100,
    (empty ? 0 : 45) + (status === "completed" ? 20 : 0) +
    (actionSignals ? 20 : 0) + (answer.length >= 700 ? 10 : 0) + (!nihil ? 5 : 0)
  ));
  if (!proof) score = Math.min(score, 89);
  return { passed: !empty && status === "completed" && !nihil && actionSignals,
    score, reasons, characterCount: answer.length, wordCount: words.length, empty, nihil,
    executionVerified: proof, executionEvidence: proof ? input.executionEvidence : null };
}

export function evaluateAgentResults(rows = [], sourceRows = []) {
  const sources = sourceRows.map(source => ({...source,url:safeHttps(source.url)})).filter(source => source.url);
  const sourceDomains = unique(sources.map(source => { try { return new URL(source.url).hostname.replace(/^www\./,"").toLowerCase(); } catch { return ""; } }).filter(Boolean));
  const datedSources = sources.filter(source => !!(source.published_at || source.publishedAt)).length;
  const agents = rows.map(row => {
    const quality = assessAgentResult({ status: row.status, result: row.result, executionEvidence: row.execution_evidence });
    const result = text(row.result);
    const sourceRefs = unique([
      ...sources.filter(source => result.includes(source.url)).map(source => source.url),
      ...(sources.length ? [...result.matchAll(/\[S(\d+)\]/g)].map(match => sources[Number(match[1]) - 1]?.url).filter(Boolean) : [])
    ]);
    const researchReasons = [];
    if (row.agent_slug === "researcher") {
      if (sources.length < 5) researchReasons.push("Sumber terbaca kurang dari 5.");
      if (sourceDomains.length < 5) researchReasons.push("Domain independen kurang dari 5.");
      if (sourceRefs.length < 3) researchReasons.push("Kutipan sumber yang benar-benar dirujuk kurang dari 3.");
      if (datedSources < 3) researchReasons.push("Sumber bertanggal kurang dari 3.");
    }
    const passed = quality.passed && researchReasons.length === 0;
    return { agentSlug: row.agent_slug, agentName: row.agent_name || row.agent_slug,
      status: row.status, ...quality, passed, evidenceCount: sourceRefs.length, sourceRefs, researchReasons };
  });
  const passed = agents.filter(agent => agent.passed).length;
  const evidenceLinked = agents.filter(agent => agent.evidenceCount > 0).length;
  const executionVerifiedCount = agents.filter(agent => agent.executionVerified).length;
  return {
    total: agents.length, passed, failed: agents.length - passed,
    evidenceLinkedAgents: evidenceLinked, executionVerifiedCount,
    executionUnverifiedCount: agents.length - executionVerifiedCount,
    researchGate: {sourceCount:sources.length,uniqueDomains:sourceDomains.length,datedSources,
      passed:!agents.some(agent=>agent.agentSlug==="researcher" && agent.researchReasons.length)},
    averageScore: agents.length ? Math.round(agents.reduce((sum, agent) => sum + agent.score, 0) / agents.length) : 0,
    status: passed === agents.length && executionVerifiedCount === agents.length ? "passed" :
      passed === agents.length ? "quality_passed_execution_unverified" : "needs_revision",
    agents
  };
}

export function validateAndRankScenarios(payload, allowed = {}) {
  const allowedAgents = new Set(allowed.agentSlugs || []);
  const allowedSources = new Set((allowed.sourceUrls || []).map(safeHttps).filter(Boolean));
  const verifiedAgents = new Set(allowed.executionVerifiedAgentSlugs || []);
  const proofByAgent = new Map((allowed.executionProofs || []).filter(verifiedExecution).map(proof=>[proof.agentSlug,proof]));
  const expected = ["best", "worst", "realistic"];
  const input = Array.isArray(payload?.scenarios) ? payload.scenarios : [];
  const byKind = new Map(input.map(item => [item?.kind, item]));
  const scenarios = expected.map(kind => {
    const item = byKind.get(kind) || {};
    const evidenceAgentSlugs = unique((Array.isArray(item.evidenceAgentSlugs) ? item.evidenceAgentSlugs : [])
      .filter(slug => allowedAgents.has(slug)));
    const sourceUrls = unique((Array.isArray(item.sourceUrls) ? item.sourceUrls : [])
      .map(safeHttps).filter(url => allowedSources.has(url)));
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
    if (!evidenceAgentSlugs.length) missing.push("referensi hasil agen terverifikasi");
    const executionLinked = evidenceAgentSlugs.some(slug=>verifiedAgents.has(slug) && proofByAgent.has(slug));
    if (!executionLinked) missing.push("bukti eksekusi independen (log/artefak/test run)");
    if (!sourceUrls.length) missing.push("sumber HTTPS yang benar-benar tersimpan pada run");
    const evidenceScore = Math.min(evidenceAgentSlugs.length, 4) * 12 + Math.min(sourceUrls.length, 4) * 10 + (executionLinked ? 20 : 0);
    const completeness = (assumptions.length ? 10 : 0) + (risks.length ? 10 : 0) +
      (mitigations.length ? 10 : 0) + (text(item.trigger) ? 5 : 0) + (text(item.outcome) ? 10 : 0);
    const scenarioFit = kind === "realistic" ? 15 : 8;
    const passed = missing.length === 0;
    return {
      kind, title: text(item.title), outcome: text(item.outcome), trigger: text(item.trigger),
      assumptions, risks, mitigations, evidenceAgentSlugs, sourceUrls, executionLinked,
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
      ? "Skenario diperingkat dari referensi hasil agen, sumber yang cocok dengan basis data run, kelengkapan risiko, mitigasi, asumsi, dan kecocokan skenario."
      : "Tidak ada skenario yang lolos validasi bukti dan kelengkapan; tidak ada alternatif yang dipilih."
  };
}
