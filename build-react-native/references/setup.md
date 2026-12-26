# Memasang alur build lokal

Untuk proyek yang belum punya script build. Tunjukkan rencana perubahan ke user sebelum menulis file.

## Expo (managed / prebuild)

1. Salin `assets/build-helper.js` ke `scripts/build-helper.js`. Alurnya: cek signing → naik versi → `expo prebuild` → Gradle/Xcode → `artifacts/<varian>/<platform>/`.
2. Tambahkan script di `package.json`:

   ```json
   "build:dev": "node scripts/build-helper.js development android",
   "build:preview": "node scripts/build-helper.js preview android",
   "build:prod": "node scripts/build-helper.js production android",
   "build:dev:ios": "node scripts/build-helper.js development ios",
   "build:preview:ios": "node scripts/build-helper.js preview ios",
   "build:prod:ios": "node scripts/build-helper.js production ios"
   ```

3. Jadikan `package.json` satu-satunya sumber versi. Di `app.config.js`:

   ```js
   const { version } = require("./package.json");
   const [major, minor, patch] = version.split(".").map(Number);
   const buildNumber = major * 1000000 + minor * 1000 + patch; // 1.4.1 -> 1004001
   // expo.version = version
   // expo.ios.buildNumber = String(buildNumber)
   // expo.android.versionCode = buildNumber
   ```

   Jika app sudah ada di store, pastikan angka ini lebih besar dari nomor build terakhir. Jika tidak, pertahankan skema lama.

4. Buat `.env.local`, `.env.preview`, `.env.production` dengan variabel yang sama lengkapnya. Isi `APPLE_TEAM_ID` untuk iOS.
5. Tambahkan ke `.gitignore`: `artifacts/`, `.env*`, `!.env.example`, `*.jks`, `*.p8`, `*.p12`, `*.mobileprovision`.
6. Paket `expo-dev-client` diperlukan untuk varian development.

## React Native CLI (tanpa Expo)

Jangan pakai `build-helper.js`, karena script itu bergantung pada `expo prebuild`.

- Versi diubah di `android/app/build.gradle` (`versionCode`, `versionName`) dan iOS (`MARKETING_VERSION`, `CURRENT_PROJECT_VERSION`, atau `Info.plist`), selaras dengan `package.json`.
- Android: `cd android && ./gradlew assembleRelease` (APK) atau `bundleRelease` (AAB).
- iOS: `cd ios && pod install`, lalu `xcodebuild archive` dan `xcodebuild -exportArchive` dengan `ExportOptions.plist`. Method: `debugging`, `release-testing` (Ad Hoc), atau `app-store-connect`.
- Signing Android: `signingConfigs.release` yang membaca password dari `~/.gradle/gradle.properties` atau environment, bukan dari repo.

## Keystore

Jika app sudah pernah diunggah ke Play Console, keystore lama **wajib** dipakai. Untuk app baru, user membuatnya sendiri di terminal karena perintah ini meminta password:

```bash
keytool -genkeypair -v -keystore ~/keys/<app>-upload.jks \
  -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

Simpan keystore dan password di luar repo, dengan cadangan.
