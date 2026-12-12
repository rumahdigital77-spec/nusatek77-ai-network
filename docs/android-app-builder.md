# AI Android App Builder — NUSATEK 77

Status: peran agen dan alur kerja telah ditambahkan ke registry, AI Director, tampilan AI Agents, dan Skill Team Report.

## Tanggung jawab
- Membuat rancangan UI/UX aplikasi Android.
- Menentukan pendekatan aplikasi (native atau pembungkus website) berdasarkan kebutuhan dan acceptance criteria.
- Berkoordinasi dengan AI Developer untuk source code.
- Menyiapkan build APK untuk instalasi dan AAB untuk Google Play.
- Memeriksa konfigurasi package/version, manifest, permission, dependency, signing, build log, dan kompatibilitas.
- Menyerahkan hasil ke AI Auditor/QA untuk uji fungsional/regresi dan laporan defect.
- Menyerahkan APK kepada Owner hanya setelah artefak terverifikasi dan QA lulus.

## Alur Owner → APK
1. Owner memberi instruksi pembuatan aplikasi.
2. AI Director/Business Analyst menyusun spesifikasi, desain, dan acceptance criteria.
3. AI Developer membuat serta memperbaiki source code.
4. AI Android App Builder menjalankan build APK/AAB.
5. AI Auditor/QA menguji dan melaporkan error.
6. Owner menerima tautan APK setelah build dan QA berhasil.

## Prasyarat teknis build nyata
Repo baseline ini belum menyertakan Android project, Android SDK, Gradle wrapper, runner build, signing keystore, maupun emulator/perangkat uji. Karena itu penambahan agen ini mengaktifkan peran, instruksi, pembagian tugas, dan SOP; **belum menghasilkan APK/AAB secara otomatis**. Untuk build yang sesungguhnya diperlukan toolchain Android dan konfigurasi signing yang aman. Jangan menyimpan keystore/password di repository atau browser.

Rujukan: https://developer.android.com/build/building-cmdline · https://developer.android.com/studio/publish/app-signing · https://developer.android.com/guide/app-bundle
