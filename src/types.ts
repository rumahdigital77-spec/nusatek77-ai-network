export type AgentRole =
  | "Executive Analyst" | "Researcher" | "Business Analyst" | "Finance"
  | "Developer" | "Marketing" | "Sales" | "Operations" | "HR" | "Legal"
  | "Customer Service" | "Data Analyst" | "Android App Builder";

export type ScenarioKind = "best" | "worst" | "realistic";
export interface Evidence { label: string; sourceUrl?: string; observedAt?: string; excerpt?: string; }
export interface AgentTask { taskId: string; role: AgentRole; objective: string; context: string; }
export interface AgentResult {
  taskId: string; role: AgentRole; status: "completed" | "failed";
  answer: string; evidence: Evidence[]; assumptions?: string[];
  deliverables?: Array<{ name: string; version: string; content: string }>;
}
export interface Alternative {
  id: string; title: string; description: string;
  scenario: ScenarioKind; expectedBenefits: string[];
  risks: string[]; assumptions: string[]; evidence: Evidence[];
}
export interface QualityReport {
  passed: boolean; score: number; reasons: string[];
  evidenceCount: number; empty: boolean;
}
export interface RankedAlternative extends Alternative {
  quality: QualityReport; rankingScore: number;
}
export interface OwnerApprovalRequest {
  action: string; impact: string; proposedChange: unknown;
  evidence: Evidence[]; expiresAt?: string;
}
export interface OwnerApprovalResult { approved: boolean; approvalId?: string; reason?: string; }
