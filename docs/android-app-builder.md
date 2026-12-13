# Android App Builder — pipeline APK nyata

## Yang sudah ada
- `android/` — proyek Android (WebView) untuk https://nusatek77.vercel.app. Package `com.nusatek77.app`, minSdk 21, targetSdk 34. Mendukung login (cookie), unggah dokumen (pemilih berkas), unduh PDF laporan, dialog konfirmasi/prompt dashboard, tombol Kembali, dan halaman offline.
- `android/build-apk.sh` — build tanpa Gradle (aapt, javac, dx, zipalign, apksigner). Contoh: `./build-apk.sh kunci.jks nusatek77 <password> 2 1.0.2`.
- `.github/workflows/build-apk.yml` — build di GitHub Actions (manual atau saat `android/**` berubah), menerbitkan rilis `apk-vN` berisi APK dan SHA-256.
- `downloads/nusatek77.apk` — APK bawaan v1.0.0 yang bisa langsung diunduh.
- `/api/apk` — status build/rilis, `?download=1` untuk mengunduh APK terbaru (jatuh ke APK bawaan bila GitHub belum siap), `POST {action:"build"}` memicu build.
- Menu **AI Agents → Aplikasi Android (APK)** — tombol Unduh, Periksa status, Bangun APK baru.

## Pengaturan satu kali
1. Vercel: `GITHUB_TOKEN` (fine-grained: Actions = Read and write, Contents = Read), opsional `GITHUB_REPO` dan `GITHUB_BRANCH`.
2. GitHub Secrets: `ANDROID_KEYSTORE_BASE64` (`base64 -w0 nusatek77-release.jks`) dan `ANDROID_KEYSTORE_PASSWORD`. Tanpa ini build memakai kunci sementara dan APK tidak bisa menimpa versi yang sudah terpasang.
3. Simpan file keystore di tempat aman. Jangan commit ke repository.

## Batas yang jujur
- Build dan tanda tangan sudah diverifikasi (apksigner v1/v2/v3). Uji di perangkat/emulator nyata belum dilakukan.
- Dikirim untuk instal manual (sideload). Play Store butuh AAB, targetSdk terbaru, dan akun developer.
