NUSATEK 77 — QUANTUM-INSPIRED LEVEL 2
Isi ZIP:
- lib/quantum-inspired.js
- tests/quantum-inspired.test.js (5 tes otomatis)
- docs/quantum-inspired-level2.md
- patches/director-integration.patch

PENTING:
1. Ekstrak ZIP dahulu; jangan unggah ZIP sebagai satu file dan berharap GitHub mengekstraknya.
2. Unggah isi folder ke root repositori pada branch baru agar struktur folder tetap sama.
3. Terapkan patch integrasi pada api/director.js yang sudah ada; jangan mengganti seluruh file.
4. Jalankan: node --test tests/quantum-inspired.test.js
5. Preview deployment sebelumnya gagal karena batas Vercel Hobby maksimal 12 Serverless Functions.
   Paket ini tidak menambah endpoint, tetapi tidak merapikan jumlah fungsi lama.
6. Jangan gabungkan ke main/production sebelum build dan tes end-to-end lulus.
Implementasi memakai simulated annealing di CPU biasa, bukan komputer quantum.
