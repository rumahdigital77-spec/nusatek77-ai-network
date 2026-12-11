# NUSATEK 77 AI NETWORK

Pusat kendali multi-agent NUSATEK 77. Owner adalah administrator dan pemegang persetujuan tindakan penting.

## Status implementasi pada branch Preview
- Owner Control Center mempertahankan desain utama. Dashboard lama masih memuat sebagian angka contoh dan belum boleh dipakai sebagai laporan keuangan aktual.
- Neon PostgreSQL menyimpan registry 12 agen, task Free Agent Mode, kontrol Emergency Stop, audit, run AI Director, penugasan, hasil, dan pesan antaragen.
- `/api/director` menjalankan AI Director: merencanakan delegasi, menjalankan peran agen terpilih melalui model bersama, menyatukan hasil, dan menyimpan laporan di Neon.
- Dua belas agen adalah 12 peran spesialis yang memakai satu model bersama, bukan 12 langganan/model terpisah.
- Owner token diwajibkan pada server. Token browser hanya disimpan di sessionStorage untuk sesi tab.
- Perubahan ini berada di branch Preview; Production/main belum diubah.

## Model dan biaya
- Model Preview: `meta/muse-ember-1.1` melalui Vercel AI Gateway OIDC.
- Model tersebut dipublikasikan gratis sampai 15 Desember 2026. Kode memiliki cutoff lebih awal pada 15 Desember UTC agar tidak beralih ke billing; setelah cutoff, pemanggilan model ditolak.
- Tidak ada fallback ke model berbayar.
- Promosi model menyatakan Zero Data Retention dan No Prompt Training. Jangan kirim password, token, atau data pribadi sensitif.
- Model yang sama dipakai oleh semua peran agen. Model dan promosi dapat berubah; cek ulang sebelum mengaktifkan model baru.

## Batasan data dan kewenangan
- Database saat ini belum menghubungkan rekening bank, transaksi, akuntansi, CRM, file bisnis, atau sumber operasional. Laporan arus kas/kompetitor tidak boleh dianggap sebagai audit atau laporan aktual tanpa sumber data.
- Agen hanya menghasilkan analisis dan draf. Tidak ada pembayaran, penghapusan, publikasi, email, atau perubahan sistem otomatis.
- Emergency Stop server-side menolak tugas baru dan menghentikan pemrosesan lanjutan. Permintaan model yang sedang berlangsung mungkin perlu selesai sebelum pemeriksaan stop berikutnya.
- Persetujuan risiko dan integrasi eksternal tetap memerlukan implementasi terpisah.

## Teknologi
- Hosting: Vercel.
- Database: Neon PostgreSQL melalui Vercel Marketplace. Region Singapore harus diverifikasi dari Neon Console.
- AI: Vercel AI Gateway dengan OIDC; tidak menyimpan API key provider di browser.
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
Uji di Preview terlebih dahulu: koneksi Owner, bootstrap Neon, AI Gateway OIDC, eksekusi run, hasil per agen, laporan akhir, Emergency Stop, dan pemulihan. Jangan merge atau deploy ke Production sebelum pengujian serta persetujuan eksplisit Owner.
