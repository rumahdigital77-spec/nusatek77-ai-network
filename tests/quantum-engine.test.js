import test from "node:test";
import assert from "node:assert/strict";
import {
  QUANTUM_ENGINE_INFO, assessAgentResult, evaluateAgentResults, validateAndRankScenarios
} from "../lib/quantum-engine.js";

const goodResult = [
  "Ringkasan dan tujuan: evaluasi proses operasional.",
  "Temuan dan bukti: dokumen Owner menunjukkan dua titik kontrol yang perlu diperiksa.",
  "Analisis: risiko pertama berasal dari validasi input yang belum konsisten.",
  "Langkah dan SOP: 1) validasi data; 2) catat hasil; 3) eskalasi jika gagal.",
  "Checklist: periksa kelengkapan, cocokkan sumber, simpan jejak audit.",
  "Risiko dan kontrol: batasi akses dan wajibkan pemeriksaan kedua.",
  "Metrik KPI: tingkat penyelesaian = tugas selesai dibagi tugas masuk.",
  "Test case: input valid menghasilkan status diterima; input kosong ditolak.",
  "Data yang dibutuhkan: baseline dan pemilik proses dari Owner."
].join("\n");

const scenarios = ["best", "worst", "realistic"].map(kind => ({
  kind, title: kind + " case", outcome: "Outcome based on observed run data.",
  trigger: "Trigger: measured condition.", assumptions: ["ASUMSI: kapasitas stabil."],
  risks: ["Operational risk."], mitigations: ["Mitigation and control."],
  evidenceAgentSlugs: ["researcher"], sourceUrls: ["https://source.example/a"]
}));

test("Quantum Engine v3.1 identifies classical, evidence-gated runtime", () => {
  assert.equal(QUANTUM_ENGINE_INFO.version, "3.1.0");
  assert.equal(QUANTUM_ENGINE_INFO.ownerApprovalRequired, true);
  assert.equal(QUANTUM_ENGINE_INFO.executionEvidenceRequiredForScenarioPass, true);
});

test("rejects empty, short, and non-operational outputs", () => {
  assert.equal(assessAgentResult({status:"completed",result:""}).passed, false);
  assert.equal(assessAgentResult({status:"completed",result:"Tidak ada hasil, nihil."}).passed, false);
  assert.equal(assessAgentResult({status:"completed",result:"Saya belum bisa membantu. Silakan coba lagi nanti."}).passed, false);
});

test("accepts a substantive role deliverable but caps score without executed proof", () => {
  const report = assessAgentResult({status:"completed",result:goodResult});
  assert.equal(report.passed, true);
  assert.equal(report.executionVerified, false);
  assert.ok(report.score <= 89);
});

test("requires source diversity and citations for Researcher", () => {
  const rows = Array.from({length:5},(_,i)=>({url:`https://source${i}.example/report`,published_at:"2026-12-01"}));
  const report = goodResult + "\nRujukan [S1] [S2] [S3].";
  const evaluated = evaluateAgentResults([
    {agent_slug:"researcher",status:"completed",result:report}
  ], rows);
  assert.equal(evaluated.passed, 1);
  assert.equal(evaluated.researchGate.passed, true);
  assert.equal(evaluated.executionVerifiedCount, 0);
  assert.equal(evaluated.status, "quality_passed_execution_unverified");
});

test("Researcher fails closed when tool returns no usable source rows", () => {
  const evaluated = evaluateAgentResults([
    {agent_slug:"researcher",status:"completed",result:goodResult}
  ], []);
  assert.equal(evaluated.passed, 0);
  assert.equal(evaluated.researchGate.passed, false);
  assert.ok(evaluated.agents[0].researchReasons.length >= 3);
});

test("scenario simulation cannot pass on model-authored narrative alone", () => {
  const ranked = validateAndRankScenarios({scenarios},{
    agentSlugs:["researcher"],sourceUrls:["https://source.example/a"]
  });
  assert.equal(ranked.status,"needs_review");
  assert.equal(ranked.selected,null);
  assert.ok(ranked.scenarios.every(x=>x.quality.missing.includes("bukti eksekusi independen agen (log/artefak/test run)")));
});

test("scenario passes only with explicit independently verifiable execution proof", () => {
  const proof = {
    agentSlug:"researcher", kind:"automated-test", verified:true, exitCode:0,
    observed:"5 sources parsed and citation links matched",
    testRunId:"ci-quantum-2026-12-15-001", logUrl:"https://github.com/example/repo/actions/runs/1"
  };
  const ranked = validateAndRankScenarios({scenarios},{
    agentSlugs:["researcher"],sourceUrls:["https://source.example/a"],
    executionVerifiedAgentSlugs:["researcher"],executionProofs:[proof]
  });
  assert.equal(ranked.status,"passed");
  assert.equal(ranked.selected.kind,"realistic");
});

test("rejects non-HTTPS and unapproved scenario URLs", () => {
  const bad = scenarios.map(s=>({...s,sourceUrls:["http://not-secure.example/x"]}));
  const ranked = validateAndRankScenarios({scenarios:bad},{
    agentSlugs:["researcher"],sourceUrls:["https://source.example/a"]
  });
  assert.equal(ranked.status,"needs_review");
});
