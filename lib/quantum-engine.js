/**
 * NUSATEK 77 Quantum Intelligence Engine v3
 * Evidence-aware quality gates and scenario ranking for the existing AI Director.
 * Deterministic evaluation only; scenario narratives remain model-generated hypotheses.
 */
export const QUANTUM_ENGINE_INFO = Object.freeze({
  name: "NUSATEK 77 Quantum Intelligence Engine",
  version: "3.0.0",
  runtime: "AI Director + deterministic evidence/quality gates",
  hardware: "classical CPU; no quantum hardware required",
  ownerApprovalRequired: true
});

function text(value) { return typeof value === "string" ? value.trim() : ""; }
function unique(values) { return [...new Set(values)]; }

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
  const score = Math.max(0, Math.min(100,
    (empty ? 0 : 45) + (status === "completed" ? 20 : 0) +
    (actionSignals ? 20 : 0) + (answer.length >= 700 ? 10 : 0) + (!nihil ? 5 : 0)
  ));
  return { passed: !empty && status === "completed" && !nihil && actionSignals,
    score, reasons, characterCount: answer.length, wordCount: words.length, empty, nihil };
}

export function evaluateAgentResults(rows = [], sourceRows = []) {
  const sources = sourceRows.map(source => String(source.url || "")).filter(Boolean);
  const agents = rows.map(row => {
    const quality = assessAgentResult({ status: row.status, result: row.result });
    const result = text(row.result);
    const sourceRefs = unique([
      ...sources.filter(url => result.includes(url)),
      ...(sources.length ? [...result.matchAll(/\[S(\d+)\]/g)].map(match => sources[Number(match[1]) - 1]).filter(Boolean) : [])
    ]);
    return { agentSlug: row.agent_slug, agentName: row.agent_name || row.agent_slug,
      status: row.status, ...quality, evidenceCount: sourceRefs.length, sourceRefs };
  });
  const passed = agents.filter(agent => agent.passed).length;
  const evidenceLinked = agents.filter(agent => agent.evidenceCount > 0).length;
  return {
    total: agents.length, passed, failed: agents.length - passed,
    evidenceLinkedAgents: evidenceLinked,
    averageScore: agents.length ? Math.round(agents.reduce((sum, agent) => sum + agent.score, 0) / agents.length) : 0,
    agents
  };
}

export function validateAndRankScenarios(payload, allowed = {}) {
  const allowedAgents = new Set(allowed.agentSlugs || []);
  const allowedSources = new Set(allowed.sourceUrls || []);
  const expected = ["best", "worst", "realistic"];
  const input = Array.isArray(payload?.scenarios) ? payload.scenarios : [];
  const byKind = new Map(input.map(item => [item?.kind, item]));
  const scenarios = expected.map(kind => {
    const item = byKind.get(kind) || {};
    const evidenceAgentSlugs = unique((Array.isArray(item.evidenceAgentSlugs) ? item.evidenceAgentSlugs : [])
      .filter(slug => allowedAgents.has(slug)));
    const sourceUrls = unique((Array.isArray(item.sourceUrls) ? item.sourceUrls : [])
      .filter(url => allowedSources.has(url)));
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
    const evidenceScore = Math.min(evidenceAgentSlugs.length, 4) * 15 + Math.min(sourceUrls.length, 4) * 10;
    const completeness = (assumptions.length ? 10 : 0) + (risks.length ? 10 : 0) +
      (mitigations.length ? 10 : 0) + (text(item.trigger) ? 5 : 0) + (text(item.outcome) ? 10 : 0);
    const scenarioFit = kind === "realistic" ? 15 : 8;
    const passed = missing.length === 0;
    return {
      kind, title: text(item.title), outcome: text(item.outcome), trigger: text(item.trigger),
      assumptions, risks, mitigations, evidenceAgentSlugs, sourceUrls,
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
