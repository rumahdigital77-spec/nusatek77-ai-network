# Laporan Audit dan Perbaikan NUSATEK 77

Tanggal: 11 Desember 2026  
Branch kerja: `repair/preserve-existing-ui`

## Prinsip perubahan
- Pertahankan desain, warna, identitas, navigasi, nama menu, dan isi utama Owner Control Center.
- Jangan mengubah project KMS atau KonsiKu.
- Database yang disetujui: Neon PostgreSQL melalui Vercel Marketplace, region Singapore bila tersedia.
- Supabase tidak boleh digunakan.
- Jangan deploy perubahan ke produksi sebelum pengujian dan persetujuan Owner.

## Kondisi repository saat audit
Repository saat ini adalah website statis satu file (`index.html`), tanpa `package.json`, backend, database, maupun autentikasi. README repository juga menyatakan statusnya masih mockup antarmuka.

## Temuan penting
1. Data dashboard, agen, unit bisnis, approval, audit, biaya, dan aktivitas masih berupa array hardcoded di browser.
2. Perintah ke AI Director belum memanggil model AI; responsnya hanya simulasi di sisi browser.
3. Persetujuan hanya mengubah array lokal; belum tersimpan ke database dan belum mengikat persetujuan pada payload tindakan.
4. Koneksi GitHub, Vercel, Neon, dan media sosial belum menjalankan OAuth sungguhan.
5. Emergency Stop hanya mengubah variabel JavaScript lokal; belum menghentikan worker, queue, workflow, atau proses eksternal.
6. Angka penggunaan GPT/Gemini/Claude dan biaya merupakan contoh, bukan metrik dari provider.
7. Audit trail belum append-only di database dan dapat hilang saat halaman dimuat ulang.
8. Belum ada autentikasi Owner, MFA, role enforcement server-side, atau pemisahan data tenant di backend.

## Perbaikan aman yang sudah diterapkan pada branch kerja
- Status dashboard tidak lagi menyatakan sistem online; ditandai sebagai mode demo dan backend belum terhubung.
- Status model tidak lagi mengklaim GPT, Gemini, dan Claude sudah terpasang.
- Feed aktivitas otomatis palsu setiap 7 detik dihapus.
- Tombol Emergency Stop diberi label demo dan penjelasan bahwa penghentian lokal tidak menghentikan backend atau agen eksternal.

## Pemeriksaan
- JavaScript pada `index.html` lolos pemeriksaan sintaks setelah perubahan.
- Perubahan hanya berada di branch `repair/preserve-existing-ui`.
- Branch `main` dan deployment produksi tidak diubah.

## Urutan implementasi berikutnya
1. Siapkan aplikasi server-side secara bertahap tanpa mengubah tampilan utama.
2. Hubungkan Neon PostgreSQL melalui Vercel Marketplace; validasi region Singapore dan simpan kredensial hanya sebagai environment variables server-side.
3. Bangun autentikasi Owner, MFA, allowlist, dan sesi aman.
4. Buat skema organisasi, unit bisnis, agen, tugas, pesan, approval, audit, dan penggunaan model.
5. Hubungkan Vercel AI Gateway/AI SDK untuk GPT, Gemini, dan Claude; mulai dari satu alur uji AI Director.
6. Implementasikan approval yang terikat pada payload dan versi tindakan, idempotency key, serta fail-closed.
7. Implementasikan Emergency Stop server-side untuk queue/workflow/worker dan semua executor.
8. Uji fungsional, keamanan, isolasi data, backup/restore, dan biaya sebelum membuka pull request serta deploy preview.

## Catatan pengamanan
Jangan menampilkan tombol atau status seolah-olah fungsi produksi sudah aktif sebelum backend terkait benar-benar terhubung dan lulus pengujian. Jangan menaruh API key atau password di source code, browser, atau chat.


## Addendum — implementasi AI Director di branch Preview
Tanggal: 11 Desember 2026  
Branch: `feature/ai-director-execution`

- Menambahkan `api/director.js` dengan endpoint terproteksi token Owner.
- AI Director membuat rencana delegasi, memilih agen spesialis yang relevan, lalu menjalankan satu penugasan per request agar sesuai batas serverless.
- Menambahkan tabel Neon secara additive: `director_runs`, `director_run_steps`, dan `agent_messages`. Tabel lama dan data lama tidak dihapus.
- Hasil agen, laporan akhir, dan pesan kembali ke Director disimpan di Neon serta dicatat pada audit event.
- Tombol Command Center menggunakan API, bukan lagi notifikasi lokal.
- Emergency Stop pada dashboard menggunakan endpoint server-side yang sama dengan Free Agent Mode.
- Semua 12 peran memakai satu model bersama `meta/muse-ember-1.1`; bukan 12 model/akun terpisah.
- Model runtime diubah menjadi Groq Free Tier (openai/gpt-oss-20b) karena AI Gateway meminta metode pembayaran meskipun model terdaftar gratis. Implementasi menunggu GROQ_API_KEY dari Owner; tidak ada fallback berbayar.
- Dashboard tetap menandai angka bisnis yang belum berasal dari sumber data sebagai contoh. Database belum memiliki integrasi rekening, transaksi, CRM, dan dokumen operasional.
- Deployment Preview berhasil dibuat dan endpoint API menolak request tanpa token Owner (HTTP 401). Pengujian eksekusi ber-token dan inferensi model masih menunggu GROQ_API_KEY dari Owner pada Preview.
- Production `main` dan domain `nusatek77.vercel.app` tidak diubah.


### Pembaruan provider gratis
- Pengujian Vercel AI Gateway dari akun Vercel menghasilkan HTTP 403 dan meminta kartu pembayaran untuk mengaktifkan kredit AI gratis. Tidak ada kartu atau metode pembayaran yang ditambahkan.
- API Director kini memakai Groq Free Tier (openai/gpt-oss-20b) jika GROQ_API_KEY tersedia. Tanpa key, API menolak run dengan instruksi setup; tidak ada simulasi sukses atau fallback berbayar.
- Owner perlu membuat key melalui Groq Console dan menambahkannya sebagai environment variable GROQ_API_KEY pada target Preview di Vercel. Jangan menaruh key di chat, browser, atau repository.
- Groq mendokumentasikan batas kuota Free Tier dan kontrol Zero Data Retention. Periksa Data Controls sebelum mengirim data bisnis; jangan kirim kredensial atau data pribadi sensitif.
