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
