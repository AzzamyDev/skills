#!/usr/bin/env node
// Ringkasan kondisi build proyek React Native. Hanya membaca; nilai env tidak pernah dicetak.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = process.cwd();
const at = (...p) => path.join(root, ...p);
const has = (...p) => fs.existsSync(at(...p));
const read = (...p) => (has(...p) ? fs.readFileSync(at(...p), "utf8") : "");
const sh = (cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: root, encoding: "utf8", timeout: 20000 });
  return r.status === 0 ? (r.stdout || r.stderr).trim() : null;
};
const warnings = [];
const line = (k, v) => console.log(`${k.padEnd(18)}: ${v}`);

if (!has("package.json")) {
  console.error("package.json tidak ada. Jalankan dari root proyek.");
  process.exit(1);
}
const pkg = JSON.parse(read("package.json"));
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
if (!deps["react-native"]) {
  console.error("Bukan proyek React Native (dependency react-native tidak ada).");
  process.exit(1);
}

console.log("## Proyek");
line("Nama", pkg.name);
line("React Native", deps["react-native"]);
line("Expo", deps.expo || "tidak (React Native CLI)");
line("Dev client", deps["expo-dev-client"] ? "ada" : "tidak ada");

const locks = {
  "pnpm-lock.yaml": "pnpm", "yarn.lock": "yarn", "package-lock.json": "npm",
  "bun.lock": "bun", "bun.lockb": "bun",
};
const managers = Object.keys(locks).filter((f) => has(f)).map((f) => locks[f]);
line("Package manager", pkg.packageManager || managers.join(", ") || "tidak diketahui");
if (!pkg.packageManager && managers.length > 1)
  warnings.push("Beberapa lockfile; ikuti package manager yang dipakai script/dokumen build.");
if (!has("node_modules")) warnings.push("node_modules tidak ada; install dependency dulu.");
for (const p of ["android", "ios"]) {
  const tracked = sh("git", ["ls-files", p]);
  line(`Folder ${p}`, has(p) ? (tracked ? "ada, di git" : "ada, tidak di git") : "tidak ada");
}

console.log("\n## Script dan dokumen build");
for (const [k, v] of Object.entries(pkg.scripts || {}))
  if (/build|submit|release|^android|^ios|prebuild/.test(k)) console.log(`${k} -> ${v}`);
const docs = has("docs") ? fs.readdirSync(at("docs")).filter((f) => /build|release|rilis/i.test(f)) : [];
line("Dokumen", docs.map((d) => `docs/${d}`).join(", ") || "tidak ada");
line("eas.json", has("eas.json") ? "ada (belum tentu dipakai)" : "tidak ada");

console.log("\n## Versi");
line("package.json", pkg.version);
const gradle = read("android/app/build.gradle") || read("android/app/build.gradle.kts");
const vName = gradle.match(/versionName\s*=?\s*["']([^"']+)/)?.[1];
const vCode = gradle.match(/versionCode\s*=?\s*(\d+)/)?.[1];
if (gradle) line("Android", `${vName || "dinamis"} (${vCode || "dinamis"})`);
let iosName;
if (has("ios")) {
  const app = fs.readdirSync(at("ios")).find((d) => has("ios", d, "Info.plist"));
  const plist = app ? read("ios", app, "Info.plist") : "";
  const get = (k) => plist.match(new RegExp(`<key>${k}</key>\\s*<string>([^<]*)`))?.[1];
  iosName = get("CFBundleShortVersionString");
  if (app) line("iOS", `${iosName} (${get("CFBundleVersion")})`);
}
for (const [n, v] of [["Android", vName], ["iOS", iosName]])
  if (v && !v.includes("$") && v !== pkg.version)
    warnings.push(`Versi ${n} (${v}) berbeda dari package.json (${pkg.version}). Expo: disinkronkan saat prebuild.`);

console.log("\n## Env (nama variabel saja)");
const envKeys = (f) => {
  const out = {};
  for (const l of read(f).split(/\r?\n/)) {
    const m = l.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "") !== "";
  }
  return out;
};
const envFiles = fs.readdirSync(root).filter((f) => /^\.env(\.|$)/.test(f) && !/example|sample/.test(f));
const filled = {};
for (const f of envFiles) {
  const keys = envKeys(f);
  filled[f] = Object.keys(keys).filter((k) => keys[k]);
  line(f, Object.keys(keys).map((k) => (keys[k] ? k : `${k} (kosong)`)).join(", ") || "kosong");
}
const wanted = new Set(Object.values(filled).flat().filter((k) => k.startsWith("EXPO_PUBLIC_")));
for (const f of [".env.preview", ".env.production"]) {
  if (!has(f)) { if (wanted.size) warnings.push(`${f} tidak ada.`); continue; }
  const missing = [...wanted].filter((k) => !filled[f].includes(k));
  if (missing.length) warnings.push(`${f} tidak mengisi ${missing.join(", ")}; bisa memakai nilai lokal.`);
}
if (envFiles.length && sh("git", ["ls-files", ...envFiles]))
  warnings.push("Ada file .env yang ter-commit ke git.");

if (deps["@react-native-firebase/app"]) {
  console.log("\n## Firebase");
  for (const [f, native] of [
    ["google-services.json", "android/app/google-services.json"],
    ["GoogleService-Info.plist", null],
  ]) {
    const ok = has(f) || (native && has(native)) ||
      (has("ios") && fs.readdirSync(at("ios")).some((d) => has("ios", d, f)));
    line(f, ok ? "ada" : "TIDAK ADA");
    if (!ok) warnings.push(`${f} tidak ada.`);
  }
}

console.log("\n## Alat");
const first = (s) => (s ? s.split("\n")[0] : "TIDAK ADA");
line("Node", process.version);
line("Java", first(spawnSync("java", ["-version"], { encoding: "utf8" }).stderr));
line("Android SDK", process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT ||
  (has("android/local.properties") ? "android/local.properties" : "ANDROID_HOME belum diset"));
if (process.platform === "darwin") {
  line("Xcode", first(sh("xcodebuild", ["-version"])));
  line("CocoaPods", first(sh("pod", ["--version"])));
}

console.log("\n## Git");
const status = sh("git", ["status", "--short"]);
line("Branch", sh("git", ["branch", "--show-current"]) || "-");
line("Belum commit", status === null ? "bukan repo git" : status ? `${status.split("\n").length} file` : "bersih");

console.log("\n## Peringatan");
console.log(warnings.length ? warnings.map((w) => `- ${w}`).join("\n") : "Tidak ada.");
