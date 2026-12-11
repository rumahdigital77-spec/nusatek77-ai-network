-- NUSATEK 77 AI Director — additive schema
-- Does not modify or delete existing Free Agent Mode records.
CREATE TABLE IF NOT EXISTS director_runs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instruction text NOT NULL CHECK (char_length(instruction) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'planning'
    CHECK (status IN ('planning','running','synthesizing','completed','failed','cancelled','stopped')),
  model_id text NOT NULL,
  plan jsonb,
  report text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS director_run_steps (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id bigint NOT NULL REFERENCES director_runs(id),
  agent_slug text NOT NULL REFERENCES agent_registry(slug),
  instruction text NOT NULL CHECK (char_length(instruction) BETWEEN 1 AND 1800),
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','running','completed','failed','cancelled')),
  result text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, agent_slug)
);
CREATE INDEX IF NOT EXISTS director_run_steps_queue_idx
  ON director_run_steps(run_id, status, id);
CREATE TABLE IF NOT EXISTS agent_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id bigint NOT NULL REFERENCES director_runs(id),
  from_agent_slug text NOT NULL,
  to_agent_slug text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_messages_run_idx
  ON agent_messages(run_id, created_at);
