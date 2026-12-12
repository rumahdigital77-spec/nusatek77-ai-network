# NUSATEK 77 AI NETWORK

Pusat kendali multi-agent NUSATEK 77. Owner adalah administrator dan pemegang persetujuan tindakan penting.

## Status implementasi pada branch Preview
- Owner Control Center mempertahankan desain utama. Dashboard lama masih memuat sebagian angka contoh dan belum boleh dipakai sebagai laporan keuangan aktual.
- Neon PostgreSQL menyimpan registry 13 agen, task Free Agent Mode, kontrol Emergency Stop, audit, run AI Director, penugasan, hasil, dan pesan antaragen.
- `/api/director` menjalankan AI Director: merencanakan delegasi, menjalankan peran agen terpilih melalui model bersama, menyatukan hasil, dan menyimpan laporan di Neon.
- Tiga belas agen adalah 13 peran spesialis yang memakai satu model bersama, bukan 13 langganan/model terpisah. Peran tambahan: AI Android App Builder.
- Owner token diwajibkan pada server. Token browser hanya disimpan di sessionStorage untuk sesi tab.
- Perubahan ini berada di branch Preview; Production/main belum diubah.

## Model dan biaya
- Model Preview: `openai/gpt-oss-20b` melalui Groq API.
- Runtime memerlukan `GROQ_API_KEY` yang disimpan sebagai environment variable server-side di Vercel Preview.
- Gunakan Groq Free Tier saja. Jangan upgrade ke Developer/PayGo dan jangan tambahkan metode pembayaran.
- Batas kuota berlaku; jika key atau kuota tidak tersedia, run berhenti. Tidak ada fallback ke model berbayar.
- Groq menyatakan inference tidak disimpan secara default; log sementara untuk reliabilitas/penyalahgunaan dapat disimpan hingga 30 hari. Owner dapat mengaktifkan Zero Data Retention pada Data Controls. Jangan kirim password, token, atau data pribadi sensitif.
- Model yang sama dipakai oleh semua peran agen; bukan 12 model terpisah.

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
