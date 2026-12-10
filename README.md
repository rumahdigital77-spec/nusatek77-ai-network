# NUSATEK 77 AI NETWORK

Pusat kendali multi-agent untuk unit bisnis NUSATEK 77. Owner adalah administrator dan pemegang persetujuan tindakan penting.

## Status implementasi
- Owner Control Center: antarmuka statis yang dipertahankan dari desain awal; angka dan aktivitas dashboard masih contoh.
- Free Agent Mode: fondasi API server-side terlindungi token Owner, registry 12 agen, antrean tugas Neon, output deterministik berbasis aturan, dan Emergency Stop server-side.
- **Mode gratis ini bukan 12 model AI otonom.** Tidak menjalankan inferensi GPT/Claude/Gemini dan tidak memerlukan biaya model. Aktivasi runtime menunggu secret Owner, migrasi Neon, dan pengujian Preview.
- Belum ada autentikasi Owner/MFA penuh, integrasi eksternal, atau AI inference.

## Teknologi dan batasan
- Hosting: Vercel. Database: Neon PostgreSQL melalui Vercel Marketplace, Singapore (sin1) jika tersedia dan terverifikasi.
- **Supabase tidak digunakan.**
- AI Gateway aliases adalah konfigurasi routing, bukan bukti model sedang berjalan.
- Semua tindakan berisiko (pembayaran, penghapusan, perubahan izin, komunikasi resmi) wajib persetujuan Owner.
- Repository dan project ini terpisah dari KMS dan KonsiKu.

## Struktur
- `index.html`: Owner Control Center.\n- `free-agent.html`: panel Owner untuk antrekan tugas, melihat hasil, dan Emergency Stop mode gratis.
- `api/free-agents.js`: API Free Agent Mode dengan token Owner.
- `db/migrations/001_free_agent_mode.sql`: tabel registry, task queue, kontrol Emergency Stop, audit.
- `docs/free-agent-mode.md`: prasyarat aktivasi dan pengujian.
- `.env.example`: nama environment variables saja, tanpa nilai rahasia.

## Aktivasi Preview
Ikuti `docs/free-agent-mode.md`. Jangan merge ke Production sebelum migration, token Owner, pengujian API, audit keamanan, dan persetujuan eksplisit Owner selesai.
