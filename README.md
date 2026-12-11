# NUSATEK 77 AI NETWORK

Owner Control Center NUSATEK 77. Repository ini menggunakan Vercel Functions + Neon PostgreSQL; Supabase tidak digunakan.

## Status implementasi
- Frontend: HTML statis yang mempertahankan navigasi dan desain Control Center.
- Backend: Vercel Functions di `/api/status` dan `/api/director`.
- Database: Neon PostgreSQL melalui environment integration Vercel.
- AI Director: Groq Chat Completions; respons kosong dan kegagalan provider ditangani sebagai error, bukan dianggap sukses.
- Audit dan task: tabel `n77_tasks`, `n77_audit_logs`, dan `n77_system_state` dibuat otomatis saat API memeriksa database.
- PWA: service worker tidak lagi meminta file ikon yang tidak tersedia dan tidak mengubah respons API menjadi HTML offline.

## Environment variables wajib
Atur pada Vercel **Production dan Preview**:
- `DATABASE_URL` atau `POSTGRES_URL` (sudah disediakan oleh integrasi Neon).
- `NUSATEK_OWNER_TOKEN` — token rahasia Owner, simpan sebagai Sensitive.
- `GROQ_API_KEY` — API key Groq, simpan sebagai Sensitive.
- Opsional: `GROQ_MODEL` (default `openai/gpt-oss-20b`).

Jangan menaruh token atau API key di HTML, GitHub, atau chat. Endpoint Director memerlukan header `Authorization: Bearer <NUSATEK_OWNER_TOKEN>`.

## Endpoint
- `GET /api/status`: memeriksa koneksi Neon dan kesiapan kredensial tanpa mengungkap rahasia.
- `POST /api/director`: menerima `{ "instruction": "..." }`, menyimpan task dan audit ke Neon, lalu meminta analisis AI Director.
- Batas instruksi: 8.000 karakter.
- Emergency Stop dibaca dari `n77_system_state` dengan key `emergency_stop`; default tidak menghentikan pekerjaan.

## Database
Migration awal: `db/migrations/001_core.sql`. API juga menjalankan `CREATE TABLE IF NOT EXISTS` secara idempotent. Tidak ada tabel atau data lama yang dihapus.

## Catatan keamanan dan cakupan
AI Director yang tersedia saat ini melakukan analisis dan menyusun rencana kerja. Ia **tidak** mengklaim telah menjalankan aksi eksternal. Integrasi email, media sosial, deployment otomatis, workflow multi-agent paralel, autentikasi MFA penuh, dan approval yang mengikat payload masih memerlukan implementasi lanjutan dan kredensial/konfigurasi masing-masing. Jangan menganggap 12 peran agen sudah berjalan hanya karena 12 peran tampil di UI.

## Deploy
Push ke branch `main` akan memicu deployment Production melalui Git integration Vercel. Verifikasi endpoint `/api/status` setelah deployment.
