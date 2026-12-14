import type { AgentResult, Alternative, QualityReport, RankedAlternative } from "./types.js";

export function assessAgentResult(result: AgentResult): QualityReport {
  const reasons: string[] = [];
  const empty = !result.answer || result.answer.trim().length < 30;
  if (empty) reasons.push("Jawaban kosong atau terlalu pendek.");
  if (result.status !== "completed") reasons.push("Agen tidak menyelesaikan tugas.");
  if (!result.evidence?.length) reasons.push("Tidak ada bukti/sumber yang dilampirkan.");
  if (result.answer.toLowerCase().includes("tidak dapat") && result.answer.length < 100)
    reasons.push("Kemungkinan jawaban penolakan tanpa alternatif yang berguna.");
  const score = Math.max(0, Math.min(100,
    (empty ? 0 : 35) + (result.status === "completed" ? 20 : 0) +
    Math.min(result.evidence.length, 3) * 15 +
    (result.deliverables?.length ? 10 : 0)
  ));
  return { passed: !empty && result.status === "completed" && result.evidence.length > 0,
    score, reasons, evidenceCount: result.evidence.length, empty };
}

export function rankAlternatives(items: Alternative[]): RankedAlternative[] {
  return items.map(item => {
    const reasons: string[] = [];
    const empty = !item.description.trim();
    if (empty) reasons.push("Deskripsi alternatif kosong.");
    if (!item.evidence.length) reasons.push("Tidak ada bukti pendukung.");
    if (!item.risks.length) reasons.push("Risiko belum dianalisis.");
    // Ranking rewards traceable evidence and completeness, not model self-rating.
    const evidenceScore = Math.min(item.evidence.length, 5) * 12;
    const completeness = (item.expectedBenefits.length ? 10 : 0) +
      (item.risks.length ? 10 : 0) + (item.assumptions.length ? 5 : 0);
    const scenarioFit = item.scenario === "realistic" ? 15 : 8;
    const score = Math.min(100, evidenceScore + completeness + scenarioFit);
    const quality: QualityReport = {
      passed: !empty && item.evidence.length > 0 && item.risks.length > 0,
      score, reasons, evidenceCount: item.evidence.length, empty
    };
    return { ...item, quality, rankingScore: quality.passed ? score : 0 };
  }).sort((a, b) => b.rankingScore - a.rankingScore);
}
