# NUSATEK 77 AI NETWORK

Pusat kecerdasan buatan terintegrasi (multi-agent, multi-model) untuk seluruh unit bisnis NUSATEK 77.
Owner adalah administrator tunggal dan pemegang persetujuan tindakan penting.

## Status
Tahap awal: **mockup antarmuka** Owner Control Center (HTML statis, data kosong; isian tersimpan di browser).
Belum ada backend, database, atau autentikasi.

## Isi repository
- `index.html` : mockup Owner Control Center (satu file, tanpa build)
- `manifest.webmanifest`, `sw.js`, `icons/` : PWA agar bisa dipasang di HP dan komputer
- `docs/PWA-dan-APK.md` : cara memasang PWA dan membuat APK
- `vercel.json` : konfigurasi deploy statis dan header keamanan
- `docs/architecture/` : ringkasan blueprint
- `.env.example` : daftar variabel lingkungan untuk tahap berikutnya (kosong)

## Deploy ke Vercel
1. Import repository ini sebagai **project Vercel baru** (jangan pakai project KMS atau KonsiKu).
2. Framework Preset: **Other**. Build Command dan Output Directory dibiarkan kosong.
3. Deploy.

## Keputusan yang ditetapkan
- Hosting: Vercel. Database: Neon PostgreSQL, region Singapore (sin1).
- AI: Vercel AI Gateway + AI SDK (GPT, Gemini, Claude).
- **Supabase tidak digunakan sama sekali.**
- Repository dan project terpisah dari KMS dan KonsiKu.
- Tindakan berisiko (pembayaran, penghapusan, perubahan izin, komunikasi resmi) wajib persetujuan Owner.

## Tahapan
1. Fondasi (repo, Vercel, Neon, autentikasi Owner, skema database)
2. Mesin AI  3. Agen dan pengetahuan  4. Pusat kendali  5. Integrasi bisnis  6. Pengujian dan peluncuran
