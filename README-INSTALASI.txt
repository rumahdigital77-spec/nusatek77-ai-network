NUSATEK 77 — PATCH UPGRADE QUANTUM ENGINE 3.1
Basis: repository main pada commit 69026784544c25482551d230746828046ff7c383.

ISI ZIP (overlay patch, bukan full source project):
- lib/quantum-engine.js
- tests/quantum-engine.test.js
- docs/QUANTUM-ENGINE-3.1-HARDENING.md

CARA PASANG
1. Download ZIP ini lalu ekstrak.
2. Buka repository nusatek77-ai-network di GitHub.
3. Upload folder/file dengan mempertahankan struktur path:
   lib/quantum-engine.js (replace file lama)
   tests/quantum-engine.test.js (replace file lama)
   docs/QUANTUM-ENGINE-3.1-HARDENING.md (file baru)
4. Commit ke branch kerja terlebih dahulu. Jangan langsung menimpa main bila ingin review diff.
5. Jalankan GitHub Actions / npm test. Pastikan semua test lulus.
6. Setelah itu baru merge ke main sesuai persetujuan Owner; Vercel akan membangun sesuai konfigurasi repo.

CATATAN KOMPATIBILITAS
- API ekspor utama tetap: QUANTUM_ENGINE_INFO, assessAgentResult, evaluateAgentResults, validateAndRankScenarios.
- evaluateAgentResults kini mengembalikan field tambahan: executionVerifiedCount, executionUnverifiedCount, researchGate, status.
- Quantum scenario validator sekarang fail-closed: simulasi tidak dapat dinyatakan PASSED hanya dari narasi AI; harus ada executionProofs yang terverifikasi dan URL sumber run yang sah.
- Pemanggil director.js saat ini belum mengirim executionProofs ke validator. Karena itu, setelah patch ini, status skenario Quantum kemungkinan menjadi needs_review sampai integrasi bukti eksekusi independen ditambahkan. Ini disengaja agar tidak ada klaim Quantum PASSED palsu.
- Patch ini tidak mengubah UI, schema Neon, provider, jadwal cron, konfigurasi Vercel, maupun data lama.


LANGKAH PATCH KODE RUNTIME TAMBAHAN
Setelah menyalin isi ZIP ke root repository (gabungkan folder, jangan buat subfolder baru):
1. Jalankan: node scripts/apply-agent-hardening.mjs
2. Script menambahkan fallback mesin pencari gratis DuckDuckGo → Bing RSS pada lib/research-tools.js.
3. Script mengubah auditRun di api/director.js agar uji yang ditulis AI Auditor sendiri tidak dianggap sebagai eksekusi independen.
4. Periksa diff: git diff -- api/director.js lib/research-tools.js lib/quantum-engine.js tests/quantum-engine.test.js
5. Jalankan: npm test
6. Commit hasilnya ke GitHub. Jangan memasukkan API key/secret ke ZIP atau Git.

PENTING: Script berhenti jika struktur source berbeda dari baseline. Ia tidak melakukan perubahan parsial bila anchor tidak ditemukan.
