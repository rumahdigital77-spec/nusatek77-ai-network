# Ringkasan Blueprint NUSATEK 77 AI NETWORK

Alur: Owner -> Owner Control Center -> AI Director/Orchestrator -> Agent Layer -> Model + Data Layer.

## 12 peran agen
Director, Executive Analyst, Researcher, Business Analyst, Finance, Developer, Marketing, Sales, Operations, Data Manager, Auditor, Security.
Peran bersifat logis; tiap peran dapat diarahkan ke model yang sesuai.

## Level kewenangan
1. AI bekerja sendiri (baca data diizinkan, riset, analisis, laporan)
2. AI berdiskusi (bertukar informasi, mengkritik, minta perbaikan)
3. Wajib persetujuan (ubah database, edit produksi, kirim email, transaksi)
4. Hanya Owner (hapus permanen, ubah hak admin, keluarkan dana, keputusan strategis)

Persetujuan terikat pada rincian tindakan dan versi payload; gunakan idempotency key. Fail closed jika persetujuan tidak tersedia. Emergency Stop tersedia.

## Teknologi
Next.js + TypeScript, Vercel, Neon PostgreSQL (sin1), Vercel AI Gateway + AI SDK, Neon Managed Better Auth (MFA, owner allowlist), Vercel Workflow, Queues (Beta), Blob, Edge Config, Observability.

## Struktur repo target
apps/ (web, api, worker), packages/ (ai-core, orchestrator, model-router, agent-protocol, mcp-tools, approval-engine, permissions, knowledge, audit, shared), db/ (migrations, seed), tests/, docs/.
