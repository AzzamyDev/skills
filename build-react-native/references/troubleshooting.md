# Troubleshooting build

| Gejala | Penanganan |
| --- | --- |
| `SDK location not found` | set `ANDROID_HOME`, atau `android/local.properties` berisi `sdk.dir=...` |
| Versi Java tidak didukung | cek `java -version`; RN 0.73 ke atas memakai JDK 17 |
| Gradle kehabisan memori | naikkan `org.gradle.jvmargs` di `android/gradle.properties` |
| Build aneh setelah ganti dependency | `cd android && ./gradlew clean`; bila perlu prebuild `--clean` |
| Manifest merger failed | cari meta-data yang bentrok; perbaiki lewat config plugin dengan `tools:replace` |
| Release crash, debug normal | curigai R8; tambahkan aturan keep di `proguard-rules.pro` |
| Pod tidak cocok | `cd ios && pod install --repo-update` |
| Xcode tidak menemukan `node` | isi `ios/.xcode.env.local`: `export NODE_BINARY=<path node>` |
| Team / provisioning profile tidak ada | set `APPLE_TEAM_ID`; login di Xcode → Settings → Accounts |
| Ad Hoc gagal dipasang | UDID device harus terdaftar sebelum build, lalu build ulang |
| `profile has not been explicitly trusted` | iPhone → Settings → General → VPN & Device Management → Trust |
| App debug tidak terhubung Metro | samakan Wi-Fi; USB Android: `adb reverse tcp:8081 tcp:8081` |
| API mengarah ke alamat salah | perbaiki env varian, lalu build ulang (`EXPO_PUBLIC_*` tertanam saat build) |
| Apple menolak: purpose string (ITMS-90683) | hapus library native yang tidak dipakai, atau isi teks izin yang jelas |
| Play menolak: `versionCode` sudah dipakai | naikkan versi, build ulang |
| Play menolak: signed in debug mode | unggah file dari folder artifact yang sudah ditandatangani, bukan `android/app/build/outputs` |
| Perubahan manual native hilang | tertimpa prebuild; pindahkan ke config plugin |
