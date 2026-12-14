# NUSATEK 77 AI Network — Release 0.7.0

Status: Preview candidate; not merged to production.  
Branch: `release/v0.7.0-research-auditor`  
Base: `release/v0.6.0-skill-governance`

## Implemented in this release candidate

### 1. AI Researcher web tools (pilot)
- Server-side DuckDuckGo HTML search.
- Public HTTPS page reader with redirect checks, DNS/IP public-address validation, timeouts, HTML-only content type, and 900 KB page cap.
- Extracts title, publisher, publication date when present, description, and page text.
- Saves source title, publisher, publication date, URL, summary, and claim references to Neon table `director_research_sources`.
- Automatically routes explicit research/competitor/market-intelligence requests to AI Researcher.
- Pilot limit: 3 queries and up to 5 pages per Researcher task. This is not the requested 20-query/10-dated-source acceptance target. Reports must state partial coverage.

### 2. Plan versus execute
- Command Center offers `Kerjakan sekarang` and `Rencanakan saja`.
- Plan-only runs save the task plan and do not process queued agent work.
- A plan-only run requires an explicit Owner action before it can execute.
- The Owner approval is recorded in the audit log.

### 3. Mandatory AI Auditor
- AI Auditor runs after all successful agent tasks and on partial/failed runs.
- Audit output is stored in `director_run_audits` and shown in the run result.
- Audit decisions: `passed`, `needs_revision`, `blocked`, or `failed`.
- Memory-save requests are rejected unless the run is completed and Auditor status is `passed`.
- Individual skill activation requires `test_status=passed`.

### 4. Official roster and blueprint
The 13 specialist agents are:
1. Executive Analyst
2. Researcher
3. Business Analyst
4. Finance
5. Developer
6. Marketing
7. Sales
8. Operations
9. HR
10. Legal
11. Customer Service
12. Data Analyst
13. Android App Builder

AI Auditor is a mandatory cross-agent control service, not a 14th specialist. Security remains a cross-agent control. Data quality/governance is currently assigned to Data Analyst; a separate Data Manager role is not in the official roster.

### 5. Report completeness
- Final report includes complete per-agent result appendices, not only truncated excerpts.
- The synthesis prompt remains bounded; full agent outputs are appended after the executive report for review and PDF export.

## Explicitly not completed in 0.7.0

- Research acceptance target of 20 queries and 10 unique dated sources.
- Automated skill test suite and skill-version rollback UI.
- Model-specific token/cost/quota accounting and per-task budget enforcement.
- Provider quota remaining display. Provider limits are not reliably exposed by all free APIs.
- Email/PWA notifications, run-to-run comparison, and advanced error alerting.
- Staged summarization for large attachments; the existing 25,000-character task context limit remains.
- Read-only finance/CRM/operations connectors.
- Social publishing approval/rate limits, security penetration testing, and backup restore drill.

No paid model or paid fallback was added. No database records, existing skill memories, or prior run history were deleted. No production branch, environment secret, Neon data, or Production deployment was changed.
