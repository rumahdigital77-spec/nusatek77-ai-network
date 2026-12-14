# NUSATEK 77 AI Network — Release 0.8.0

Status: Preview candidate; not merged to Production.
Branch: fix/v0.8.0-agent-evidence-execution
Base: main at v0.7.0 commit 056ab960f8b5c95f6ba401261d3af2777a1d1b3d

## Changes

### 1. Researcher evidence workflow
- Replaces the 3-query pilot with 20 Indonesian/English query attempts.
- Runs searches concurrently with bounded concurrency and timeout; reads up to 10 unique public HTTPS pages.
- Captures actual attempted/successful query counts, read-page count, unique domains, detected publication dates, and tool failures.
- Preserves public-address/DNS validation, redirect checks, HTTPS-only access, HTML content checks, and page-size limits.
- Researcher output must map key claims to source IDs and explain cross-source verification and uncertainty.
- The AI Auditor requires at least 10 successful queries, 10 unique pages, 5 publication-dated sources, and 5 distinct source domains before an all-team skill-upgrade run can pass. These are acceptance gates, not guaranteed outcomes; unavailable search access is reported honestly.

### 2. All 13 specialist agents produce substantive deliverables
Each agent is prompted to provide:
1. Purpose and summary.
2. Evidence-backed findings.
3. Role-specific analysis.
4. An operational artifact (SOP, checklist, template, formula, or working example).
5. Risks and controls.
6. KPIs with definitions.
7. Three test cases with expected results.
8. Missing Owner data and prerequisites.

When internal data is not connected, agents must still produce a useful, clearly labeled framework and example assumptions. They must not invent internal figures or pretend to have performed unavailable work. Research sources are shared with downstream agents when relevant.

### 3. Strict Auditor gates
- An all-team skill-upgrade run must contain 13 non-empty, substantive agent results.
- Researcher activity and evidence coverage are checked using persisted source records and deterministic metrics.
- The AI Auditor must return structured checks, zero blockers, and zero warnings. Model text alone cannot override failed deterministic gates.
- A failed gate means needs_revision or blocked, never passed.

### 4. Protect applied skills and Owner approval
- Save run to memory now stores skill artifacts as drafts only.
- Drafts remain pending_owner_approval, not_applied, and not_tested.
- Existing skill activation routes continue to require passed tests and explicit Owner approval.
- Previously approved/applied skill memories remain in the separate durable registry; no old memory, run history, or Neon records are deleted.

## Preserved constraints
- Existing UI/navigation and core application flow are not redesigned.
- Existing 13 specialist agents and cross-agent Auditor/Security controls remain.
- Neon PostgreSQL remains the database; no Supabase migration.
- Free providers only; no paid fallback added.
- Daily learning remains 07:00 WITA.
- No Production secrets, Neon data, or Production deployment are changed by this candidate.

## Verification required
- GitHub Actions syntax and roster checks.
- Vercel Preview build.
- Owner-authenticated Preview run with a 13-agent skill-upgrade request.
- Verify Researcher metadata, 10 persisted source rows, source dates/domains, 13 non-empty results, and Auditor decision.
- Verify draft-only memory status and that prior applied memories remain unchanged.

A Preview build is not proof of end-to-end runtime success. Production release remains a separate Owner-approved step.