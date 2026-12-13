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
- Model Preview: `openai/gpt-oss-20b` melalui Groq API yang kompatibel dengan OpenAI.
- Owner perlu membuat API key di [Groq Console](https://console.groq.com/keys) lalu menambahkannya sebagai `GROQ_API_KEY` pada Vercel Project → Settings → Environment Variables, target Preview.
- Tetap pada Groq Free Tier. Jangan upgrade ke Developer/PayGo dan jangan menambahkan metode pembayaran. API key tidak boleh dikirim ke chat, browser, atau GitHub.
- Free Tier memiliki batas request/token; jika kuota tercapai, API mengembalikan error dan run berhenti. Tidak ada fallback berbayar.
- Eksekusi membatasi 3–5 agen relevan per perintah dan menjalankan satu agen per request untuk mengurangi lonjakan kuota.
- Pengecualian: jika Owner menulis eksplisit "semua agen" / "13 agen", AI Director menugaskan seluruh 13 agen (agen yang terlewat diisi otomatis). Ini memakai kira-kira 15 panggilan model per run; hasil tiap agen dipotong 1.500 karakter saat disintesis bila hasilnya lebih dari 6.

## Privasi dan batasan
- Groq menyatakan input/output inference tidak disimpan secara default; log sementara untuk reliabilitas atau penyalahgunaan dapat disimpan hingga 30 hari. Owner dapat mengaktifkan Zero Data Retention di Data Controls. Tetap jangan kirim password, token, atau data pribadi sensitif.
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
