# Changelog NUSATEK 77 AI Network

Patokan awal: `docs/baseline-2026-12-13.md` (v0.2.0, snapshot 12 Des 2026). Setiap perubahan di bawah dibandingkan dengan baseline tersebut.

## 2026-12-13 — Revisi A: penghapusan menu

Permintaan Owner: hapus menu yang dinilai kurang baik.

**Dihapus dari Owner Control Center:** Model Management, Task Management, Business Units, Finance & Cost, Security Center, Audit Trail.

**Menu setelah revisi (12 menu, 5 grup):**
- Kendali: Executive Dashboard, AI Command Center, Approval Center
- Jaringan AI: AI Agents, Komunikasi AI
- Knowledge Center: Knowledge Center, Skill Team Report
- Bisnis: Social Publishing, Reports & Analytics, Integrasi Bisnis
- Sistem: System Settings, Blueprint

**Perubahan teknis (hanya `index.html`):** entri halaman pada objek `V`, daftar grup `NG`, ikon menu, serta kode pendukung yang tidak lagi terpakai (pencarian Audit Trail `al()`/`audQ`, tombol "Majukan" Task Management, array `UN` dan `TK`).

**Tidak berubah:**
- Semua endpoint API, skema dan data Neon. Audit server-side (`agent_audit_events`) tetap mencatat dan tetap dipakai laporan WhatsApp; yang hilang hanya tampilannya di dashboard.
- Emergency Stop (tombol di header), login Owner, dan semua halaman lain (isi dan tampilan identik dengan baseline).
- Halaman Blueprint tetap menyebut "Security Center" dan "Audit & Cost Center" sebagai modul arsitektur target; itu deskripsi blueprint, bukan menu.

**Verifikasi:** `node --check` lolos untuk semua inline script; 12 halaman tersisa dirender di jsdom dan hasilnya identik dengan baseline; tidak ada galat runtime baru. Belum diuji di browser nyata atau Preview Vercel.

**Catatan:** prinsip lama "pertahankan nama menu" (`docs/repair-status.md`) dikesampingkan untuk enam menu ini atas permintaan eksplisit Owner.

## Revisi Android App Builder — 13 Desember 2026
- Menambah agen ke-13: AI Android App Builder pada registry Free Agent, AI Director, UI AI Agents, dan Skill Team Report.
- Menambahkan SOP spesifikasi/desain → Developer → Android Builder → Auditor/QA → Owner.
- Menambahkan dokumentasi prasyarat build APK/AAB dan larangan mengklaim artefak yang belum dibuat.

## Revisi C — WhatsApp Owner Gateway
- Menambahkan endpoint webhook Meta untuk menerima pesan teks, memverifikasi challenge dan signature, serta membatasi pengirim hanya ke nomor Owner.
- Menambahkan antrean pesan WhatsApp di Neon dan worker terjadwal yang menghubungkan pesan Owner ke AI Director.
- Menambahkan balasan penerimaan, perintah STATUS, dan pengiriman hasil akhir kembali ke WhatsApp.
- Menambahkan workflow GitHub Actions setiap 5 menit dan dokumentasi konfigurasi Meta/Vercel/GitHub.
- Menyelaraskan registry dan daftar penugasan menjadi 13 spesialis: Executive Analyst, Researcher, Business Analyst, Finance, Developer, Marketing, Sales, Operations, HR, Legal, Customer Service, Data Analyst, Android App Builder. AI Director menjadi koordinator terpisah.
- Peran legacy Data Manager, Auditor, Security dinonaktifkan dari registry aktif tanpa menghapus riwayat tugasnya.

## Revisi D — Memori per agen dari hasil run (13 Desember 2026)
- `api/skill-reports.js`: aksi baru `save_run_to_memory` (simpan hasil tiap agen pada satu run ke memori agen itu), `approve_apply_skill` (aktifkan satu draf skill), `revoke_memory` (cabut memori). GET kini mengembalikan daftar `memory`. Semua aksi tercatat di `agent_skill_approval_audit`.
- `api/director.js`: memori agen yang dikirim ke model kini diurutkan terbaru lebih dulu (maks. 6 per agen) agar pemotongan 12.000 karakter tidak membuang memori terbaru.
- `index.html`: tombol "Simpan hasil ke memori agen" pada panel run dan riwayat; tombol per skill dan kartu "Memori aktif per agen" (dengan tombol Cabut) di Skill Team Report.
- Env opsional `SKILL_REPORTS_PREVIEW_WRITE=1` mengizinkan penulisan memori di Preview untuk pengujian.

## Revisi E — Pipeline APK nyata (13 Desember 2026)
- Menambah `android/` (proyek WebView + `build-apk.sh`), `.github/workflows/build-apk.yml`, `lib/apk.js`, `api/apk.js`, dan `downloads/nusatek77.apk` (v1.0.0).
- Dashboard: kartu "Aplikasi Android (APK)" di menu AI Agents (Unduh, Periksa status, Bangun APK baru).
- AI Director: bila instruksi menyebut apk/aab/android, status pipeline APK nyata dari sistem disisipkan ke konteks agen agar laporan berdasar fakta, bukan "tidak ada artefak".
- `sw.js` cache dinaikkan ke n77-v4.
- Laporan akhir AI Director untuk instruksi apk/aab/android selalu diawali blok "FAKTA SISTEM — STATUS APK" yang ditulis sistem (bukan model), berisi versi, SHA-256, status build, dan cara unduh; model dilarang menyatakan APK tidak ada bila fakta itu tersedia.


## 0.8.0 — Agent Evidence & Execution Quality (Preview candidate)
- Researcher upgraded from 3-query pilot to 20 bilingual query attempts, up to 10 read sources, source-domain coverage, and explicit tool-failure metrics.
- All 13 specialists receive a substantive output contract: findings, role-specific analysis, operational artifact, risk controls, KPIs, test cases, and missing-data requirements. Agents must not stop at “belum tersedia”.
- Researcher evidence is shared with downstream agents in the same run when relevant.
- AI Auditor now has deterministic gates for 13 substantive outputs, 20 Researcher query attempts, 10 read sources, and source-domain diversity; model approval alone cannot override failed gates.
- Saving a run to the Skill Team Report now creates a draft only. It is not marked approved or applied until tests pass and the Owner explicitly approves it.
- Existing UI, 13-agent roster, Neon data, history, applied skills, free-only provider failover, and 07:00 WITA daily-learning schedule are preserved.
- Preview candidate only; no Production deployment or database migration is performed by this branch.


## v0.9.0 — Skill Version Governance
- Setiap artefak memiliki versi tersendiri; pembaruan harian menautkan versi baru ke versi sebelumnya.
- Skill Team Report menyimpan hash artefak, bukti uji, serta arsip versi dan event pengujian.
- Pengujian skill menjalankan tiga simulasi skenario independen; penerapan satu skill tetap mensyaratkan `test_status=passed` dan persetujuan Owner.
- Penghapusan arsip skill ditolak. Pencabutan memori hanya menonaktifkan versi dari konteks runtime; artefak dan riwayat tetap tersimpan.
- Status pekerjaan, hasil uji, persetujuan Owner, dan penerapan runtime tetap dipisahkan.
