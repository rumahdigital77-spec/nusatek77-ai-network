# Free Agent Mode — Aktivasi Aman 12 Agen

## Cakupan
Implementasi ini menambahkan registry 12 agen, antrean tugas persisten Neon, hasil kerja berbasis aturan, dan Emergency Stop server-side. Ini adalah **mode gratis berbasis aturan, bukan 12 model AI otonom**. Tidak ada inferensi GPT, Claude, Gemini, biaya model, atau integrasi eksternal. Setiap agen menghasilkan checklist/kerangka kerja sesuai perannya; tidak mengarang data atau fakta.

Agen tidak mengirim pesan, menerbitkan konten, melakukan pembayaran, menghapus data, atau mengubah sistem produksi.

## Prasyarat aktivasi
1. Verifikasi project Neon dan region database benar-benar Singapore (sin1); nama environment variable bukan bukti region.
2. Pastikan DATABASE_URL tersedia sebagai environment variable server-side Preview.
3. Buat token Owner acak minimal 32 byte dan simpan di Vercel sebagai NUSATEK_OWNER_TOKEN untuk Preview. Jangan masukkan token ke GitHub, browser, atau chat.
4. Buka halaman `/free-agent.html` pada Preview, masukkan token Owner, lalu tekan **Hubungkan & periksa status**. Tombol ini menjalankan bootstrap skema Neon secara idempotent dan mendaftarkan 12 agen; SQL migration di repository tetap tersedia sebagai opsi manual.
5. Uji GET registry, enqueue, run, stop, dan resume dari halaman Preview.
6. Setelah seluruh tes dan tinjauan keamanan, minta persetujuan Owner sebelum merge/deploy Production.

## Endpoint
- POST dengan action=setup — siapkan tabel Neon dan registry 12 agen (idempotent; token Owner wajib).
- GET /api/free-agents — daftar agen, 50 tugas terakhir, dan 50 jejak audit.
- POST dengan action=enqueue, agentSlug, instruction — antrekan tugas.
- POST dengan action=run, taskId — hasilkan output berbasis aturan.
- POST dengan action=stop atau resume — Emergency Stop server-side.

Semua endpoint memerlukan token Owner. Tanpa token valid request ditolak. Kredensial database tidak dikirim ke browser.

## Batasan
- Output adalah kerangka/checklist deterministik, bukan jawaban model bahasa.
- Memerlukan migration Neon dan secret Owner sebelum dapat dijalankan.
- Belum ada autentikasi pengguna/MFA, multi-tenant, worker latar belakang, integrasi eksternal, atau koneksi model AI.
- Emergency Stop melindungi endpoint mode gratis ini saja; bukan kill switch untuk provider/layanan lain.
- Jangan klaim agen AI produksi aktif sebelum tes runtime dan kontrol keamanan lengkap.
