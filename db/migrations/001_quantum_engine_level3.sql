-- Neon PostgreSQL migration. Review against existing schema before applying.
-- Versioned records preserve previously applied agent skills.
CREATE TABLE IF NOT EXISTS quantum_engine_runs (
  run_id text PRIMARY KEY,
  objective text NOT NULL,
  selected_alternative jsonb NOT NULL,
  agent_results jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_skill_artifact_versions (
  id bigserial PRIMARY KEY,
  agent_role text NOT NULL,
  artifact_name text NOT NULL,
  version text NOT NULL,
  content jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_role, artifact_name, version)
);

CREATE TABLE IF NOT EXISTS quantum_owner_approvals (
  id bigserial PRIMARY KEY,
  action text NOT NULL,
  impact text NOT NULL,
  proposed_change jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('pending','approved','rejected')),
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
