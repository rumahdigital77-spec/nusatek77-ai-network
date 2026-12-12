-- Additive migration for WhatsApp Owner Gateway and the requested 13 specialist roster.
-- Preserve legacy agent rows and historical runs; deactivate superseded specialist roles.
UPDATE agent_registry SET enabled=false, ordinal=ordinal+100
WHERE slug IN ('data-manager','auditor','security');
UPDATE agent_registry SET ordinal=ordinal+100
WHERE slug IN ('android-app-builder','hr','legal','customer-service','data-analyst');

INSERT INTO agent_registry(slug,name,description,ordinal,enabled) VALUES
('hr','AI HR','Rekrutmen, pengembangan SDM, dan kebijakan HR',10,true),
('legal','AI Legal','Telaah kontrak, kepatuhan, dan risiko hukum',11,true),
('customer-service','AI Customer Service','Layanan pelanggan, respons, dan eskalasi',12,true),
('data-analyst','AI Data Analyst','Analisis data, kualitas, dan insight',13,true),
('android-app-builder','AI Android App Builder','Desain UI Android, konversi website, build APK/AAB, dan QA handoff',14,true)
ON CONFLICT (slug) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,ordinal=EXCLUDED.ordinal,enabled=true;

CREATE TABLE IF NOT EXISTS whatsapp_inbound_queue (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  wa_message_id text UNIQUE NOT NULL,
  sender_number text NOT NULL,
  message_text text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed','rejected')),
  director_run_id bigint,
  result_text text,
  error_text text,
  received_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS whatsapp_inbound_queue_status_idx ON whatsapp_inbound_queue(status,received_at);
