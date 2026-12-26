---
name: build-react-native
description: Menjalankan tahapan build aplikasi React Native / Expo dari awal sampai file siap dibagikan atau diunggah ke store - deteksi pola build proyek, preflight, build debug/preview/production untuk Android (APK/AAB) dan iOS (IPA), verifikasi hasil, lalu catatan rilis versi. Gunakan saat user mengetik /build-react-native, atau meminta "build app", "bikin APK/AAB/IPA", "rilis ke Play Store/TestFlight", "naikkan versi lalu build", menyiapkan script build di proyek React Native, atau memperbaiki build Gradle/Xcode yang gagal. Bukan untuk membuat fitur atau screen.
---

# Build React Native

Bawa proyek dari source ke artifact yang **terbukti benar**: versi, signing, dan alamat API sesuai varian. Build yang sukses di terminal belum tentu layak rilis, sehingga verifikasi adalah bagian dari pekerjaan.

Prinsip utama: **ikuti pola proyek**. Jika proyek sudah punya script build atau dokumen build, pakai itu. Pola bawaan di `assets/` hanya untuk proyek yang belum punya.

Argumen opsional, urutan bebas: `[development|preview|production] [android|ios] [patch|minor|major|none]`. Contoh: `/build-react-native production android minor`.

## 1. Kenali proyek

Dari root proyek, jalankan (hanya membaca, nilai env tidak ditampilkan):

```bash
node <folder-skill>/scripts/preflight.js
```

Lalu baca script build yang dilaporkan dan dokumen build-nya (`docs/build.md`, README). Tentukan alurnya:

| Kondisi | Alur |
| --- | --- |
| Ada script build lokal (`build:*` memanggil gradle/xcodebuild) | pakai script itu |
| Script `build:*` memanggil `eas build` | pakai EAS sesuai profile di `eas.json` |
| Tidak ada script build | baca `references/setup.md`, tawarkan pemasangannya |

`eas.json` atau script `submit:*`/`update:*` bisa berupa sisa lama. Yang menentukan adalah isi script `build:*` dan dokumennya. Jika dokumen berbeda dengan script, ikuti script dan laporkan perbedaannya.

Jika ada beberapa lockfile, pakai package manager yang dipanggil script build atau tertulis di dokumen.

## 2. Tentukan target

Ambil varian, platform, dan kenaikan versi dari permintaan user. Tanyakan sekali saja, hanya untuk yang belum jelas.

| Varian | Untuk | Android | iOS |
| --- | --- | --- | --- |
| development | coding, butuh Metro | APK debug | IPA debugging |
| preview | uji internal, berdiri sendiri | APK release | IPA Ad Hoc |
| production | store | AAB | IPA App Store |

Cari tahu apakah script menaikkan versi otomatis. Store menolak nomor build yang pernah diunggah, sedangkan mengulang build yang gagal tidak perlu versi baru (misalnya `--bump=none`).

## 3. Preflight

Selesaikan temuan preflight untuk target ini sebelum build, karena build native lama dan gagal di akhir itu mahal:

- **Env:** varian harus punya semua variabel `EXPO_PUBLIC_*` sendiri. Nilai ini tertanam ke bundle, jadi variabel yang jatuh ke `.env.local` bisa membuat app rilis memanggil API lokal.
- **Git:** catat perubahan yang belum di-commit, supaya bisa dibedakan dari perubahan akibat build.
- **File rahasia lokal:** `google-services.json`, `GoogleService-Info.plist`, keystore. Jika hilang, minta user menaruhnya; jangan membuat file palsu.
- **Kode:** jalankan typecheck (`tsc --noEmit`) dan lint bila tersedia. Untuk production, laporkan error dan minta keputusan user sebelum lanjut. Jangan memperbaiki kode yang tidak diminta.

`expo prebuild --clean` menghapus dan membuat ulang folder native. Pakai hanya setelah plugin, dependency native, atau SDK berubah, dan setelah memastikan tidak ada perubahan manual di `android/`/`ios/` yang belum menjadi config plugin.

## 4. Build

Jalankan script build di background dan tunggu notifikasi selesai. Build pertama bisa memakan waktu lama.

**Build yang membutuhkan password** (umumnya Android production): jangan minta password di chat dan jangan menuliskannya di perintah, karena akan tersimpan di riwayat. Jika variabel password belum ada di environment, beri user perintah lengkap untuk dijalankan di terminalnya sendiri, lalu lanjutkan ke verifikasi setelah user bilang selesai.

Jika gagal, baca error **pertama** di log, bukan baris terakhir, lalu lihat `references/troubleshooting.md`. Perbaiki penyebabnya dan ulangi tanpa menaikkan versi lagi. Berhenti dan lapor jika error yang sama muncul dua kali.

## 5. Verifikasi hasil

```bash
bash <folder-skill>/scripts/verify-artifact.sh <file.apk|aab|ipa> [host-api-yang-diharapkan]
```

Cocokkan:

- versi dan nomor build sama dengan `package.json` / app config;
- penanda tangan AAB production **bukan** `Android Debug`;
- host API sesuai varian (host saja, jangan tampilkan isi file env).

Untuk preview/development, tawarkan pemasangan ke device (`adb install -r`, atau `xcrun devicectl device install app`). Untuk production Android dengan R8/minify aktif, sarankan uji alur utama pada build release, karena R8 dapat membuang kode yang hanya gagal saat runtime.

## 6. Tutup rilis

Tampilkan file yang berubah karena build. Biasanya `package.json`, versi native, dan lockfile Pod. Tawarkan commit dengan gaya pesan dari `git log` proyek, misalnya `chore(release): bump version ke X.Y.Z`. Commit, tag, push, dan unggah ke store hanya atas permintaan user.

Akhiri dengan ringkasan:

```
Build <varian> <platform> v<versi> (<nomor build>)
File       : <path artifact> (<ukuran>)
Signing    : <identitas>
API        : <host>
Belum dicek: <yang tidak bisa diverifikasi>
Berikutnya : <langkah unggah atau bagikan>
```
