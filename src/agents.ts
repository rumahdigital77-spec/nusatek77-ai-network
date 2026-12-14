import type { AgentRole } from "./types.js";

export const BASELINE_AGENTS: readonly AgentRole[] = [
  "Executive Analyst", "Researcher", "Business Analyst", "Finance",
  "Developer", "Marketing", "Sales", "Operations", "HR", "Legal",
  "Customer Service", "Data Analyst", "Android App Builder",
] as const;

export function validateRoster(activeRoles: string[]): { missing: AgentRole[]; unexpected: string[] } {
  return {
    missing: BASELINE_AGENTS.filter(role => !activeRoles.includes(role)),
    unexpected: activeRoles.filter(role => !BASELINE_AGENTS.includes(role as AgentRole)),
  };
}
