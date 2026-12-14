# NUSATEK 77 AI NETWORK

Pusat kendali multi-agent NUSATEK 77. Owner adalah administrator dan pemegang persetujuan tindakan penting.

## Status implementasi pada branch Preview
- Owner Control Center mempertahankan desain utama. Dashboard lama masih memuat sebagian angka contoh dan belum boleh dipakai sebagai laporan keuangan aktual.
- Neon PostgreSQL menyimpan registry 13 agen, task Free Agent Mode, kontrol Emergency Stop, audit, run AI Director, penugasan, hasil, dan pesan antaragen.
- `/api/director` menyediakan mode rencana (tidak menjalankan agen sebelum persetujuan Owner) dan mode eksekusi; setiap run wajib melewati AI Auditor sebelum laporan final.
- AI Researcher pilot memakai pencarian web dan pembaca halaman publik dengan pemeriksaan HTTPS/IP publik, batas waktu/ukuran, dan pencatatan sumber ke Neon. Pilot saat ini dibatasi 3 query dan maksimal 5 halaman; target 20 query/10 sumber belum diklaim.
- Roster spesialis resmi: Executive Analyst, Researcher, Business Analyst, Finance, Developer, Marketing, Sales, Operations, HR, Legal, Customer Service, Data Analyst, Android App Builder. AI Auditor adalah layanan kontrol lintas-agen, bukan agen spesialis ke-14; Security juga kontrol lintas-agen.
- Tiga belas agen adalah 13 peran spesialis yang memakai satu model bersama, bukan 13 langganan/model terpisah. Peran tambahan: AI Android App Builder.
- Owner token diwajibkan pada server. Token browser hanya disimpan di sessionStorage untuk sesi tab.
- Perubahan ini berada di branch Preview; Production/main belum diubah.

## Riset, audit, dan mode kerja

- Researcher pilot menyimpan metadata sumber (judul, penerbit, tanggal bila tersedia, URL, ringkasan) pada `director_research_sources`.
- Setiap laporan akhir wajib memiliki catatan `director_run_audits`. Kegagalan auditor menghentikan finalisasi.
- Hasil run hanya dapat diajukan ke memori jika run selesai dan audit berstatus `passed`; skill individual hanya dapat diterapkan jika `test_status=passed`.
- Mode `plan` menyimpan rencana saja. Eksekusi memerlukan tindakan persetujuan Owner pada Command Center.

## Model dan biaya
- Router Preview mencoba provider gratis berurutan: Groq Free → Google Gemini Free → OpenRouter Free.
- Default model Groq: `openai/gpt-oss-20b`; dapat diubah dengan `GROQ_MODEL`.
- Default model Gemini: `gemini-3.5-flash-lite`; dapat diubah dengan `GEMINI_MODEL`. Model lama `gemini-2.5-flash` sudah tidak digunakan.
- Default OpenRouter: `openrouter/free`; dapat diubah dengan `OPENROUTER_MODEL`. Alias gratis ini tetap bergantung pada model gratis yang sedang tersedia di OpenRouter.
- API key yang diperlukan bersifat opsional per provider: `GROQ_API_KEY`, `GEMINI_API_KEY`, dan `OPENROUTER_API_KEY`. Simpan hanya sebagai environment variables server-side di Vercel Preview; jangan masukkan nilainya ke GitHub atau browser.
- Router memvalidasi teks akhir, mencatat alasan respons kosong/terpotong, mencoba ulang satu kali untuk kegagalan sementara atau output kosong, lalu berpindah ke provider berikutnya.
- Tidak ada fallback berbayar yang disengaja. Jangan aktifkan billing atau model berbayar; ketersediaan kuota gratis tetap mengikuti batas akun masing-masing provider.
- Model yang sama dipakai bersama oleh seluruh agen; jumlah agen bukan jumlah langganan/model terpisah.

## Batasan data dan kewenangan
- Database saat ini belum menghubungkan rekening bank, transaksi, akuntansi, CRM, file bisnis, atau sumber operasional. Laporan arus kas/kompetitor tidak boleh dianggap sebagai audit atau laporan aktual tanpa sumber data.
- Agen hanya menghasilkan analisis dan draf. Tidak ada pembayaran, penghapusan, publikasi, email, atau perubahan sistem otomatis.
- Emergency Stop server-side menolak tugas baru dan menghentikan pemrosesan lanjutan. Permintaan model yang sedang berlangsung mungkin perlu selesai sebelum pemeriksaan stop berikutnya.
- Persetujuan risiko dan integrasi eksternal tetap memerlukan implementasi terpisah.

## Agen Android App Builder
Peran ke-13 tersedia di registry dan AI Director. SOP mencakup spesifikasi/desain → Developer → Android Builder → Auditor/QA → Owner. Build APK/AAB nyata masih memerlukan Android SDK/Gradle runner, signing keystore, dan perangkat/emulator uji; lihat `docs/android-app-builder.md`.

## Teknologi
- Hosting: Vercel.
- Database: Neon PostgreSQL melalui Vercel Marketplace. Region Singapore harus diverifikasi dari Neon Console.
- AI: Groq API Free Tier; API key hanya di environment server-side, tidak pernah di browser atau GitHub.
- Supabase tidak digunakan.
- Project ini terpisah dari KMS dan KonsiKu.

## Struktur
- `index.html`: Owner Control Center.
- `free-agent.html`: autentikasi token Owner, registry, status, dan kontrol Emergency Stop.
- `api/free-agents.js`: registry, antrean aturan, audit, dan Emergency Stop.
- `api/director.js`: perencanaan, eksekusi peran agen, sintesis laporan, dan riwayat.
- `db/migrations/001_free_agent_mode.sql`: registry, task queue, kontrol, audit.
- `db/migrations/002_director_execution.sql`: tabel run, penugasan, dan pesan antaragen.
- `docs/ai-director-execution.md`: alur dan batasan eksekusi.
- `.env.example`: nama environment variables tanpa nilai rahasia.

## Pengujian dan rilis
Uji di Preview terlebih dahulu: koneksi Owner, bootstrap Neon, GROQ_API_KEY, eksekusi run, hasil per agen, laporan akhir, Emergency Stop, dan pemulihan. Jangan merge atau deploy ke Production sebelum pengujian serta persetujuan eksplisit Owner.


## WhatsApp Owner Gateway (Revisi C)

- Owner dapat mengirim instruksi teks ke WhatsApp Business nomor sistem.
- Meta webhook memverifikasi signature dan allowlist nomor Owner.
- Pesan disimpan di antrean Neon, diproses AI Director dan 13 agen spesialis, lalu hasil dikirim kembali ke WhatsApp.
- Setup, secrets, keterbatasan waktu pemrosesan, dan pengujian: `docs/whatsapp-owner-gateway.md`.
- Terapkan migrasi `db/migrations/003_whatsapp_gateway_and_13_agents.sql` ke database Preview terlebih dahulu.
