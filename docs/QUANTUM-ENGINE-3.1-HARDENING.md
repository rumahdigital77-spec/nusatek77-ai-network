# Quantum Engine 3.1 — Hardening dan batas verifikasi

## Tujuan
Memisahkan empat hal yang sebelumnya mudah tercampur:
1. hasil teks substantif;
2. sumber eksternal yang benar-benar dibaca dan dirujuk;
3. skenario simulasi yang masih berupa hipotesis;
4. pengujian/eksekusi yang memiliki bukti independen.

## Perubahan
- Gerbang hasil agen memakai batas minimum panjang, jumlah kata, struktur, dan artefak operasional.
- Skor tidak dapat mencapai 100 tanpa bukti eksekusi yang dapat diverifikasi.
- Researcher harus memiliki minimal lima sumber HTTPS valid dari lima domain, minimal tiga sumber bertanggal, dan minimal tiga referensi sumber yang muncul di hasil.
- URL hanya diterima jika HTTPS dan tanpa kredensial tertanam.
- Skenario best/worst/realistic tidak dapat berstatus PASSED hanya karena AI menulis expected/observed/verdict. Harus ada execution proof dengan `verified: true`, status/exit code sukses, observasi aktual, dan locator log/artefak/test-run.
- Status `quality_passed_execution_unverified` membedakan hasil teks yang baik dari tugas yang benar-benar dieksekusi.

## Hal yang tidak boleh disimpulkan
- Lulus gerbang konten bukan bukti seluruh pekerjaan telah dijalankan.
- Banyak kata atau checklist bukan bukti riset.
- Sumber yang tersimpan belum tentu dikutip oleh klaim.
- Simulasi skenario bukan prediksi pasti.
- Engine ini berjalan di CPU klasik; nama Quantum adalah nama produk/mesin intelijen, bukan klaim memakai komputer kuantum.

## Integrasi yang masih diperlukan
Pemanggil `api/director.js` saat ini memanggil:
`validateAndRankScenarios(payload, { agentSlugs, sourceUrls })`.

Agar Quantum dapat mencapai PASSED, integrasi berikutnya harus mengirim:
- `executionVerifiedAgentSlugs`
- `executionProofs` berisi hasil CI/test runner atau artefak aktual, bukan teks buatan model.

Contoh struktur bukti (data contoh untuk pengujian saja):
```json
{
  "agentSlug": "developer",
  "kind": "automated-test",
  "verified": true,
  "exitCode": 0,
  "observed": "Unit tests passed: 42/42",
  "testRunId": "ci-run-id",
  "logUrl": "https://github.com/owner/repo/actions/runs/123"
}
```
Jangan membuat nilai contoh di atas tampil sebagai hasil produksi.

## Pengujian
Jalankan:
`npm test`

Test mencakup hasil kosong, hasil operasional, validitas sumber Researcher, sumber non-HTTPS, serta skenario yang hanya boleh lulus jika bukti eksekusi independen tersedia.

## Batas paket ini
Paket ini adalah patch overlay untuk dua file, bukan full repository. Ia tidak mengubah `api/director.js`, provider pencarian web, database Neon, cron, UI, atau Vercel. Karena itu ia memperketat penilaian Quantum dan membuat kekurangan integrasi terlihat; ia tidak dengan sendirinya membuat 13 agen memiliki akses ke CRM, transaksi, HRIS, dokumen hukum, perangkat Android, atau layanan eksternal yang belum tersambung.


## Perbaikan runtime opsional yang disertakan
`node scripts/apply-agent-hardening.mjs`:
- Menambah fallback pencarian web gratis DuckDuckGo → Bing RSS. URL hasil tetap melalui validasi HTTPS dan pemeriksaan alamat publik.
- Mengubah AI Auditor supaya output `observed` yang dibuat oleh model sendiri tidak dinilai sebagai pengujian independen. Upgrade tetap tertahan sampai ada log CI/test-run/artefak aktual.
