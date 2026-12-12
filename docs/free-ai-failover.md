# Free AI Failover — NUSATEK 77

## Tujuan
Memulihkan router AI ketika Groq menghasilkan respons kosong, kuota habis, atau Gemini mengembalikan model tidak ditemukan. Perubahan ini tidak memerlukan migrasi database dan tidak mengubah data Neon.

## Urutan provider
1. Groq Free — default `openai/gpt-oss-20b`.
2. Gemini Free — default `gemini-3.5-flash-lite`.
3. OpenRouter Free — default `openrouter/free`.

Provider tanpa API key akan dilewati. Tidak ada provider berbayar yang ditambahkan secara otomatis. Kuota gratis tetap bergantung pada kelayakan akun dan batas pemakaian masing-masing vendor.

## Environment variables
Tambahkan di Vercel Preview (jangan Production sebelum Owner menyetujui):

- `GROQ_API_KEY` — key Groq Free.
- `GEMINI_API_KEY` — key dari Google AI Studio.
- `OPENROUTER_API_KEY` — key OpenRouter.
- `GROQ_MODEL` — opsional; default `openai/gpt-oss-20b`.
- `GEMINI_MODEL` — opsional; default `gemini-3.5-flash-lite`.
- `OPENROUTER_MODEL` — opsional; default `openrouter/free`.

Jangan menempelkan API key ke chat, commit Git, atau variabel browser seperti `NEXT_PUBLIC_*`.

## Perubahan teknis
- Gemini tidak lagi memanggil `gemini-2.5-flash`; model default diubah ke `gemini-3.5-flash-lite`.
- Permintaan Gemini hanya mengirim parameter generasi yang diperlukan untuk model tersebut.
- Respons OpenAI-compatible diperiksa sampai ke `choices[0].message.content`.
- Jika respons kosong, router mencatat `finish_reason` dan token usage bila tersedia.
- Kegagalan sementara / respons kosong dicoba ulang satu kali dengan batas output lebih besar dan instruksi jawaban akhir yang eksplisit.
- Jika percobaan ulang gagal, router melanjutkan ke provider berikutnya.
- Error 400/401/403/404/422 tidak diulang karena umumnya membutuhkan perbaikan konfigurasi atau akses.

## Uji Preview
1. Pastikan branch ini terhubung ke Vercel Preview, bukan Production.
2. Tambahkan hanya API key yang memang tersedia; jangan aktifkan billing berbayar.
3. Redeploy Preview setelah environment variables diperbarui.
4. Jalankan pemeriksaan koneksi provider melalui menu AI Director.
5. Jalankan instruksi uji singkat, lalu pastikan run dan hasil agen tersimpan di Neon.
6. Periksa Vercel Function Logs untuk baris `[NUSATEK AI] Provider aktif`, `Percobaan ulang`, dan `Failover`.
7. Jika semua provider gagal, pekerjaan tetap tercatat gagal; jalankan ulang setelah kuota/akses pulih.

## Batasan
Perubahan ini memperbaiki routing dan validasi respons, tetapi tidak dapat menjamin layanan vendor selalu tersedia atau kuota gratis tidak habis. Uji nyata membutuhkan API key aktif dan kuota pada akun Owner.
