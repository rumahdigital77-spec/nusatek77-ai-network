# Ringkasan Blueprint NUSATEK 77 AI NETWORK

Alur: Owner -> Owner Control Center -> AI Director/Orchestrator -> Agent Layer -> Model + Data Layer.

## 13 peran agen
Director, Executive Analyst, Researcher, Business Analyst, Finance, Developer, Marketing, Sales, Operations, Data Manager, Auditor, Security, Android App Builder.

### Tanggung jawab AI Android App Builder
1. Membuat desain dan tampilan aplikasi.
2. Mengubah website menjadi aplikasi Android.
3. Membuat aplikasi Android dari kebutuhan Owner/pengguna.
4. Berkoordinasi dengan AI Developer untuk menulis dan memperbaiki source code.
5. Menyiapkan dan menjalankan build APK serta mendeteksi error pada runner Android yang tersedia.
6. Menguji hasil build awal dan menyerahkan pengujian fungsional/regresi kepada AI Auditor/QA.
7. Menghasilkan APK untuk diunduh dan dipasang setelah artefak benar-benar tersedia.
8. Menyiapkan AAB untuk publikasi Google Play.

### Alur pembuatan APK/AAB
1. Owner memberikan perintah pembuatan aplikasi.
2. AI Director bersama Business Analyst menyusun spesifikasi, acceptance criteria, dan desain.
3. AI Developer membuat dan memperbaiki source code.
4. AI Android App Builder menyiapkan proyek Android dan menjalankan build APK/AAB.
5. AI Auditor/QA menguji fungsi, kompatibilitas, keamanan dasar, dan melaporkan error.
6. Owner menerima APK untuk diunduh setelah build dan QA berhasil. AAB disiapkan untuk proses publikasi Google Play.

**Batas implementasi:** kemampuan build nyata memerlukan Android SDK/Gradle, runner build, konfigurasi signing/keystore, dan perangkat/emulator uji. Agen tidak boleh menyatakan APK/AAB selesai jika prasyarat atau artefak belum tersedia.
Peran bersifat logis; tiap peran dapat diarahkan ke model yang sesuai.

## Level kewenangan
1. AI bekerja sendiri (baca data diizinkan, riset, analisis, laporan)
2. AI berdiskusi (bertukar informasi, mengkritik, minta perbaikan)
3. Wajib persetujuan (ubah database, edit produksi, kirim email, transaksi)
4. Hanya Owner (hapus permanen, ubah hak admin, keluarkan dana, keputusan strategis)

Persetujuan terikat pada rincian tindakan dan versi payload; gunakan idempotency key. Fail closed jika persetujuan tidak tersedia. Emergency Stop tersedia.

## Teknologi
Next.js + TypeScript, Vercel, Neon PostgreSQL (sin1), Vercel AI Gateway + AI SDK, Neon Managed Better Auth (MFA, owner allowlist), Vercel Workflow, Queues (Beta), Blob, Edge Config, Observability.

## Struktur repo target
apps/ (web, api, worker), packages/ (ai-core, orchestrator, model-router, agent-protocol, mcp-tools, approval-engine, permissions, knowledge, audit, shared), db/ (migrations, seed), tests/, docs/.
