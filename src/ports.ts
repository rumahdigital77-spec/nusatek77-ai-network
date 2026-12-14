import type {
  AgentTask, AgentResult, Alternative, OwnerApprovalRequest,
  OwnerApprovalResult, Evidence,
} from "./types.js";

export interface AgentPort { execute(task: AgentTask): Promise<AgentResult>; }
export interface PlannerPort {
  plan(objective: string, context: string): Promise<{ tasks: AgentTask[]; alternatives: Alternative[] }>;
}
export interface KnowledgePort {
  saveRun(input: { runId: string; objective: string; results: AgentResult[]; selected: Alternative }): Promise<void>;
  saveSkillArtifact(input: { role: string; name: string; version: string; content: string }): Promise<void>;
  loadRelevant(objective: string): Promise<string>;
}
export interface ApprovalPort { request(input: OwnerApprovalRequest): Promise<OwnerApprovalResult>; }
export interface AuditPort {
  record(event: { runId: string; type: string; detail: unknown; evidence?: Evidence[] }): Promise<void>;
}
