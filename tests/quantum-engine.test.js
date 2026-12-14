import test from "node:test";
import assert from "node:assert/strict";
import {
  QUANTUM_ENGINE_INFO,
  assessAgentResult,
  evaluateAgentResults,
  validateAndRankScenarios
} from "../lib/quantum-engine.js";

const goodResult = [
  "Ringkasan dan tujuan: evaluasi proses.",
  "Temuan: alur saat ini memiliki dua risiko utama.",
  "Analisis: risiko pertama dapat dikurangi melalui validasi input.",
  "Langkah: lakukan pemeriksaan, catat hasil, dan eskalasi bila gagal.",
  "Checklist: verifikasi data, cek bukti, dokumentasikan keputusan.",
  "Risiko dan kontrol: audit log wajib disimpan.",
  "Metrik: ukur tingkat penyelesaian dan jumlah kegagalan.",
  "Data yang dibutuhkan: baseline operasional dari Owner."
].join("\n");

test("Quantum Engine reports version 3 and requires Owner approval", () => {
  assert.equal(QUANTUM_ENGINE_INFO.version, "3.1.0");
  assert.equal(QUANTUM_ENGINE_INFO.ownerApprovalRequired, true);
});

test("quality gate rejects empty and nihil results", () => {
  assert.equal(assessAgentResult({status:"completed",result:""}).passed, false);
  assert.equal(assessAgentResult({status:"completed",result:"Tidak ada hasil, nihil, belum ada informasi."}).passed, false);
});

test("quality gate accepts substantive operational output", () => {
  const report = assessAgentResult({status:"completed",result:goodResult});
  assert.equal(report.passed, true);
  assert.ok(report.score >= 80);
});

test("run evaluation maps source labels only to sources in this run", () => {
  const evaluated = evaluateAgentResults([
    {agent_slug:"researcher",status:"completed",result:goodResult+"\nSumber [S1] dan https://source.example/a"}
  ], [{url:"https://source.example/a"}]);
  assert.equal(evaluated.passed, 1);
  assert.equal(evaluated.evidenceLinkedAgents, 1);
  assert.deepEqual(evaluated.agents[0].sourceRefs, ["https://source.example/a"]);
});

test("scenario rank validates all three scenarios and prefers realistic when otherwise equal", () => {
  const scenarios = ["best","worst","realistic"].map(kind => ({
    kind, title:kind+" case", outcome:"Outcome based on the available agent report.",
    trigger:"Trigger: observed condition in the run.",
    assumptions:["Assumption clearly marked for Owner review."],
    risks:["Operational risk."], mitigations:["Mitigation and control."],
    evidenceAgentSlugs:["researcher"], sourceUrls:["https://source.example/a"]
  }));
  const ranked = validateAndRankScenarios({scenarios},{
    agentSlugs:["researcher"],sourceUrls:["https://source.example/a"]
  });
  assert.equal(ranked.status,"passed");
  assert.equal(ranked.scenarios.length,3);
  assert.equal(ranked.selected.kind,"realistic");
});

test("scenario engine fails closed when no valid agent evidence exists", () => {
  const scenarios = ["best","worst","realistic"].map(kind => ({
    kind, title:kind+" case", outcome:"Outcome.",
    trigger:"Trigger.", assumptions:["Assumption."], risks:["Risk."],
    mitigations:["Mitigation."], evidenceAgentSlugs:["invented-agent"], sourceUrls:[]
  }));
  const ranked = validateAndRankScenarios({scenarios},{agentSlugs:[],sourceUrls:[]});
  assert.equal(ranked.status,"needs_review");
  assert.equal(ranked.selected,null);
});


test("Quantum v3.1 caps unverified execution scores", () => {
  const result = assessAgentResult({status:"completed",result:goodResult});
  assert.equal(result.executionVerified,false);
  assert.ok(result.score<=89);
});

test("model-authored scenario without independent execution proof remains needs_review", () => {
  const scenarios=["best","worst","realistic"].map(kind=>({
    kind,title:kind,outcome:"Outcome",trigger:"Trigger",assumptions:["Assumption"],
    risks:["Risk"],mitigations:["Mitigation"],evidenceAgentSlugs:["researcher"],
    sourceUrls:["https://source.example/a"]
  }));
  const result=validateAndRankScenarios({scenarios},{
    agentSlugs:["researcher"],sourceUrls:["https://source.example/a"]
  });
  assert.equal(result.status,"needs_review");
  assert.equal(result.selected,null);
});
