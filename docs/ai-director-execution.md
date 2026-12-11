# AI Director — eksekusi multi-agent

## Alur
1. Owner menghubungkan token di `/free-agent.html`. Token hanya disimpan pada `sessionStorage` tab aktif.
2. Owner mengirim instruksi dari AI Command Center.
3. `POST /api/director` dengan `action=execute` meminta AI Director menyusun rencana dan menyimpan run serta penugasan di Neon.
4. Browser memanggil `action=process` berulang. Setiap pemanggilan memproses satu agen agar fungsi serverless tidak menunggu 12 model call sekaligus.
5. Hasil agen disimpan pada `director_run_steps` dan pesan antaragen pada `agent_messages`.
6. AI Director menyatukan hasil menjadi laporan akhir di `director_runs.report`.
7. `GET /api/director?runId=...` membaca run dan hasilnya. Riwayat juga tercatat di `agent_audit_events`.

## Model gratis dan batas biaya
- Model Preview: `meta/muse-ember-1.1` melalui endpoint Chat Completions AI Gateway.
- Vercel mengautentikasi deployment melalui OIDC token. Tidak ada API key model di browser.
- Promosi gratis diumumkan sampai 15 Desember 2026. Implementasi menghentikan permintaan pada awal 15 Desember UTC sebagai cutoff konservatif. Tidak ada fallback ke model berbayar.
- Jika OIDC tidak tersedia, model menolak permintaan, atau promosi berakhir, run gagal dengan status yang terlihat. Sistem tidak mengarang hasil.

## Privasi dan batasan
- Promosi Meta Muse Ember 1.1 menyatakan Zero Data Retention dan No Prompt Training. Tetap jangan kirim password, token, data pribadi sensitif, atau rahasia perusahaan.
- Model menerima instruksi Owner dan konteks peran agen. Backend belum membaca rekening, transaksi, CRM, dokumen, atau data operasional perusahaan.
- Karena itu, AI Finance hanya dapat menyusun analisis berdasarkan data yang diberikan dan menyebutkan data yang belum tersedia; ia tidak boleh mengklaim telah membaca arus kas aktual.
- Agen tidak memiliki alat untuk pembayaran, menghapus data, mengirim email, mempublikasikan konten, atau mengubah konfigurasi.
- Emergency Stop memblokir tugas baru dan menghentikan proses lanjutan. Permintaan model yang sedang berlangsung tidak dapat dibatalkan di sisi provider, tetapi hasilnya tidak disimpan jika stop terdeteksi sebelum penyimpanan.

## Endpoint
- `POST /api/director` — `{ "action": "execute", "instruction": "..." }`
- `POST /api/director` — `{ "action": "process", "runId": 123 }`
- `POST /api/director` — `{ "action": "cancel", "runId": 123 }`
- `GET /api/director` — 20 run terakhir.
- `GET /api/director?runId=123` — satu run lengkap dengan hasil agen.

Semua endpoint memerlukan `Authorization: Bearer <NUSATEK_OWNER_TOKEN>` dan `DATABASE_URL` Neon. Tabel dibuat secara idempotent oleh API; file migrasi ini disediakan untuk pencatatan skema.
