# NUSATEK 77 AI Network — Release 0.6.0

Tanggal: 14 Desember 2026  
Branch: `release/v0.6.0-skill-governance`

## Perubahan terverifikasi pada patch ini

- Versi paket dan endpoint `/api/version` diselaraskan ke `0.6.0`.
- Scheduler Vercel untuk `/api/daily-learning` dikoreksi ke `07:00 Asia/Makassar` (`23:00 UTC`).
- Label diagnostik scheduler diselaraskan dengan jadwal aktual.
- GitHub Actions memeriksa konsistensi versi, cron, dan label jadwal.
- Roster 13 agen, database Neon, provider gratis, Owner authorization, Emergency Stop, serta pemisahan arsip laporan dan memori skill tidak diubah.

## Batas yang tetap dinyatakan secara jujur

- Daily learning saat ini menghasilkan draf skill berdasarkan model dan artefak internal yang tersedia. Job ini tidak memiliki web-search runtime; karena itu target 20 query dan 10 sumber unik tidak boleh diklaim terpenuhi.
- `completed` pada job pembelajaran berarti draf berhasil dibuat dan disimpan, bukan riset eksternal, pengujian operasional, atau penerapan skill selesai.
- Draf tetap `not_tested`, `draft_only_no_change_requested`, dan `not_applied` sampai pengujian aktual dan persetujuan Owner.
- Skill yang sudah disetujui tersimpan terpisah di `agent_applied_skills`; arsip laporan tidak menjadi satu-satunya tempat penyimpanan memori skill.
- Tidak ada migrasi database, perubahan data Neon, perubahan kredensial, atau tindakan berbayar pada patch ini.

## Gate rilis

1. GitHub Actions harus lulus pemeriksaan sintaks, roster 13 agen, durable skill registry, dan konsistensi versi/jadwal.
2. Preview Vercel harus READY.
3. Smoke test Owner login, AI Director, 13 hasil agen, Emergency Stop, Skill Team Report, dan endpoint versi harus dilakukan.
4. Production/main hanya diperbarui setelah hasil Preview ditinjau dan disetujui Owner.

## Catatan

Patch ini memperbaiki konsistensi rilis dan jadwal pembelajaran. Ini bukan klaim bahwa seluruh 13 agen telah memiliki riset web mendalam atau skill operasional yang sudah diuji.
