import type { AgentPort, PlannerPort, KnowledgePort, ApprovalPort, AuditPort } from "./ports.js";
import { assessAgentResult, rankAlternatives } from "./quality.js";
import type { AgentResult, Alternative } from "./types.js";

export class QuantumIntelligenceEngine {
  constructor(private deps: {
    planner: PlannerPort; agents: AgentPort; knowledge: KnowledgePort;
    approval: ApprovalPort; audit: AuditPort;
  }) {}

  async run(input: { runId: string; objective: string; context: string }) {
    const memory = await this.deps.knowledge.loadRelevant(input.objective);
    const plan = await this.deps.planner.plan(input.objective, `${input.context}\n\nRelevant knowledge:\n${memory}`);
    const results: AgentResult[] = await Promise.all(
      plan.tasks.map(task => this.deps.agents.execute(task).catch(error => ({
        taskId: task.taskId, role: task.role, status: "failed" as const,
        answer: `Agent execution failed: ${String(error)}`, evidence: []
      })))
    );
    const quality = results.map(result => ({ role: result.role, ...assessAgentResult(result) }));
    const ranked = rankAlternatives(plan.alternatives);
    const selected = ranked.find(item => item.quality.passed) ?? ranked[0];
    if (!selected) throw new Error("No viable alternative: planner returned no alternatives.");

    await this.deps.audit.record({ runId: input.runId, type: "quantum_analysis_completed",
      detail: { quality, rankedAlternatives: ranked.map(({ id, rankingScore, quality }) => ({ id, rankingScore, quality })) },
      evidence: selected.evidence });

    await this.deps.knowledge.saveRun({ runId: input.runId, objective: input.objective, results, selected });

    return {
      runId: input.runId, results, quality, alternatives: ranked,
      selectedAlternative: selected,
      requiresOwnerApproval: true,
      note: "Hasil rekomendasi belum mengeksekusi tindakan. Minta persetujuan Owner untuk setiap perubahan berdampak."
    };
  }

  async requestImpactfulAction(input: {
    action: string; impact: string; proposedChange: unknown; evidence: import("./types.js").Evidence[];
  }) {
    const approval = await this.deps.approval.request(input);
    await this.deps.audit.record({ runId: "approval", type: "owner_approval_decision",
      detail: { action: input.action, ...approval }, evidence: input.evidence });
    return approval;
  }
}
