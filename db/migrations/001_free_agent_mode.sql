-- NUSATEK 77 AI NETWORK — Free Agent Mode
-- Additive migration. Verify Neon project/region and backup before applying.
CREATE TABLE IF NOT EXISTS agent_registry (
  slug text PRIMARY KEY, name text NOT NULL, description text NOT NULL,
  ordinal integer NOT NULL UNIQUE, enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS system_control (
  id integer PRIMARY KEY CHECK (id = 1),
  emergency_stop boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS agent_tasks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  agent_slug text NOT NULL REFERENCES agent_registry(slug),
  instruction text NOT NULL CHECK (char_length(instruction) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','completed','cancelled')),
  result text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agent_tasks_status_created_idx ON agent_tasks(status, created_at DESC);
CREATE TABLE IF NOT EXISTS agent_audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor text NOT NULL, action text NOT NULL, detail text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO agent_registry(slug,name,description,ordinal) VALUES
('ai-director','AI Director','Koordinasi instruksi Owner dan pembagian tugas',1),
('executive-analyst','AI Executive Analyst','Laporan eksekutif dan KPI',2),
('researcher','AI Researcher','Riset pasar dan kompetitor',3),
('business-analyst','AI Business Analyst','Kelayakan usaha dan risiko',4),
('finance','AI Finance','Anggaran dan analisis keuangan',5),
('developer','AI Developer','Audit kode dan pengembangan aplikasi',6),
('marketing','AI Marketing','Strategi pemasaran dan draf konten',7),
('sales','AI Sales','Penjualan dan pengelolaan prospek',8),
('operations','AI Operations','Operasional dan SOP',9),
('data-manager','AI Data Manager','Dokumentasi dan integritas data',10),
('auditor','AI Auditor','Pemeriksaan hasil dan kepatuhan',11),
('security','AI Security','Pemeriksaan keamanan dan akses',12)
ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name, description=EXCLUDED.description, ordinal=EXCLUDED.ordinal;
INSERT INTO system_control(id,emergency_stop) VALUES (1,false) ON CONFLICT (id) DO NOTHING;
-- Application API only inserts audit rows; no update/delete route is exposed.
