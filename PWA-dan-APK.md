# PWA dan APK Android

## PWA (sudah termasuk di repo ini)
File: `manifest.webmanifest`, `sw.js`, folder `icons/`. Setelah deploy ke Vercel (HTTPS):
- Android (Chrome): menu titik tiga, lalu "Instal aplikasi" atau "Tambahkan ke layar utama".
- iPhone (Safari): Bagikan, lalu "Tambahkan ke Layar Utama".
- Komputer (Chrome/Edge): ikon instal di bilah alamat.

## APK / AAB (dibuat di luar chat)
Jalur termudah: https://www.pwabuilder.com
1. Masukkan alamat situs Vercel Anda, lalu pilih paket Android.
2. Unduh paket, dan ikuti petunjuknya untuk menandatangani aplikasi (simpan file keystore dengan aman, jangan masuk ke GitHub).
3. Hasilnya `.apk` (untuk dipasang langsung) atau `.aab` (untuk Google Play).
Untuk tampilan tanpa bilah alamat, pasang Digital Asset Links (`/.well-known/assetlinks.json`) sesuai petunjuk PWABuilder.
Alternatif: Capacitor + Android Studio.
