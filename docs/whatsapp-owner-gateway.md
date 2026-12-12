# WhatsApp Owner Gateway — NUSATEK 77

## Tujuan dan alur
1. Owner mengirim instruksi/pertanyaan melalui WhatsApp.
2. Meta WhatsApp Cloud API mengirim webhook ke `GET/POST https://<domain>/api/whatsapp-webhook`.
3. Endpoint memverifikasi challenge Meta dan tanda tangan `X-Hub-Signature-256` memakai `META_APP_SECRET`.
4. Pesan teks hanya diterima sebagai perintah jika nomor pengirim sama persis dengan `WHATSAPP_OWNER_NUMBER` setelah normalisasi angka. Pesan dari nomor lain dicatat sebagai `rejected` dan tidak diteruskan ke AI.
5. Pesan Owner dimasukkan ke antrean Neon `whatsapp_inbound_queue`; webhook mengirim tanda terima.
6. Worker terjadwal memulai AI Director (`POST /api/director`, action `execute`) lalu memproses satu langkah AI Director per pemanggilan worker.
7. Setelah run berakhir, hasil atau status gagal dikirim kembali ke nomor Owner melalui WhatsApp.

## 13 peran agen
Daftar peran produk yang diminta: Executive Analyst, Researcher, Business Analyst, Finance, Developer, Marketing, Sales, Operations, HR, Legal, Customer Service, Data Analyst, dan Android App Builder. AI Director adalah koordinator/orchestrator, bukan salah satu dari 13 spesialis tersebut. Catatan: registry dan pemetaan peran pada baseline Revisi B masih memiliki beberapa slug lama; sinkronisasi penuh 13 spesialis (termasuk HR, Legal, Customer Service, Data Analyst) merupakan pekerjaan terpisah yang harus diselesaikan sebelum menyatakan semua 13 peran dapat ditugaskan.

## Konfigurasi Meta
- Buat aplikasi Meta dengan produk WhatsApp dan hubungkan WhatsApp Business Account/nomor pengirim.
- Atur Callback URL ke `https://<domain>/api/whatsapp-webhook`.
- Buat nilai acak rahasia untuk `WHATSAPP_VERIFY_TOKEN`, masukkan nilai yang sama saat verifikasi webhook Meta.
- Subscribe field webhook `messages`.
- Tambahkan secret server-side di Vercel: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_OWNER_NUMBER` (format internasional angka saja, contoh `628...`), `WHATSAPP_VERIFY_TOKEN`, `META_APP_SECRET`, `DATABASE_URL`, `NUSATEK_OWNER_TOKEN`, `CRON_SECRET`, dan `APP_BASE_URL`.
- Jangan menaruh token atau secret di HTML, `NEXT_PUBLIC_*`, GitHub source, atau mengirimkannya melalui chat.
- `WHATSAPP_TEMPLATE_NAME` dan `WHATSAPP_TEMPLATE_LANGUAGE` hanya diperlukan untuk endpoint laporan/test berbasis template lama; balasan percakapan memakai text message dalam customer-service window yang dibuka oleh pesan Owner.

## Worker
GitHub Actions workflow `.github/workflows/whatsapp-worker.yml` berjalan setiap 5 menit dan memanggil `/api/whatsapp-worker`. Tambahkan GitHub Actions repository secrets:
- `NUSATEK_APP_BASE_URL` = `https://nusatek77.vercel.app`
- `NUSATEK_CRON_SECRET` = nilai yang sama dengan `CRON_SECRET` di Vercel.

Worker memproses satu langkah per pemanggilan agar tidak menjalankan seluruh pekerjaan agen dalam satu request serverless. Waktu penyelesaian dapat beberapa interval (umumnya beberapa menit), tergantung jumlah agen yang dipilih dan kuota provider AI gratis. GitHub Actions schedule bersifat best-effort dan dapat tertunda; workflow dapat diuji manual melalui Actions → WhatsApp Owner Gateway Worker → Run workflow.

## Keamanan dan batasan
- Nomor Owner adalah allowlist tunggal. Perubahan nomor memerlukan update environment variable dan redeploy.
- Webhook POST wajib memiliki signature Meta yang valid. Jika runtime tidak menyediakan raw request body (`req.rawBody`), webhook menolak request; jangan menonaktifkan verifikasi signature.
- Pesan duplikat dicegah dengan unique `wa_message_id`.
- Worker hanya menerima `CRON_SECRET`; endpoint AI Director dipanggil server-to-server menggunakan `NUSATEK_OWNER_TOKEN`.
- Emergency Stop tetap diberlakukan oleh AI Director.
- Perintah melalui WhatsApp tidak memberikan hak untuk menghapus data, mengubah Production, mengirim transaksi, atau melakukan tindakan berisiko tanpa approval Owner.
- Pesan `STATUS` menampilkan ringkasan antrean.
- Pengiriman pesan dan penggunaan AI bergantung pada ketersediaan Meta, GitHub Actions, Vercel, Neon, serta kuota gratis provider AI. Tidak dijamin selalu real-time atau selalu gratis.

## Endpoint
- `GET /api/whatsapp-webhook` — verifikasi callback Meta.
- `POST /api/whatsapp-webhook` — menerima webhook pesan.
- `GET /api/whatsapp-worker` — worker terjadwal, wajib `Authorization: Bearer <CRON_SECRET>`.
- `GET /api/whatsapp-report` — laporan/status integrasi yang sudah ada (Owner authorization).
