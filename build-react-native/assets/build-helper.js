#!/usr/bin/env node
// Build lokal tanpa EAS: naik versi -> expo prebuild -> gradle / xcodebuild -> artifacts/
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const [env, platform, ...rest] = process.argv.slice(2);
const flags = rest.filter((f) => f.startsWith("--"));

const usage =
  "Usage: node scripts/build-helper.js <development|preview|production> <android|ios> [--bump=patch|minor|major|none] [--clean]\n" +
  "Android production wajib: --keystore=<path> [--key-alias=upload]";

if (
  !["development", "preview", "production"].includes(env) ||
  !["android", "ios"].includes(platform)
) {
  console.error(usage);
  process.exit(1);
}

const bumpFlag = flags.find((f) => f.startsWith("--bump="));
const bump = bumpFlag
  ? bumpFlag.split("=")[1]
  : env === "development"
    ? "none"
    : "patch";
if (!["patch", "minor", "major", "none"].includes(bump)) {
  console.error(usage);
  process.exit(1);
}

function parseDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    let key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (key.startsWith("export ")) key = key.slice(7).trim();
    if (key) out[key] = val;
  }
  return out;
}

const envFile = path.join(
  root,
  env === "preview"
    ? ".env.preview"
    : env === "production"
      ? ".env.production"
      : ".env.local",
);
const fileEnv = {
  ...parseDotEnv(path.join(root, ".env.local")),
  ...parseDotEnv(envFile),
  APP_VARIANT: env,
};
if (!fs.existsSync(envFile)) {
  console.warn(`Env ${path.basename(envFile)} tidak ada — pakai .env.local`);
}

const localOnly = Object.keys(parseDotEnv(path.join(root, ".env.local"))).filter(
  (k) => k.startsWith("EXPO_PUBLIC_") && !parseDotEnv(envFile)[k],
);
if (env !== "development" && localOnly.length) {
  console.warn(`PERINGATAN: ${localOnly.join(", ")} memakai nilai .env.local`);
}

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    stdio: "inherit",
    cwd: root,
    env: { ...process.env, ...fileEnv },
    ...opts,
  });
  if (res.status !== 0) {
    console.error(`\nGagal: ${cmd} ${args.join(" ")}`);
    process.exit(res.status ?? 1);
  }
}

function bumpVersion(version, kind) {
  const [major, minor, patch] = version.split(".").map(Number);
  if ([major, minor, patch].some(Number.isNaN)) {
    console.error(`Versi tidak valid di package.json: ${version}`);
    process.exit(1);
  }
  if (kind === "major") return `${major + 1}.0.0`;
  if (kind === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function flagValue(name) {
  const flag = flags.find((f) => f.startsWith(`--${name}=`));
  return flag ? flag.slice(name.length + 3) : "";
}

function askSecret(label) {
  const res = spawnSync(
    "bash",
    ["-c", 'read -rsp "$1" v </dev/tty && echo >/dev/tty && printf %s "$v"', "_", label],
    { stdio: ["inherit", "pipe", "inherit"], encoding: "utf8" },
  );
  if (res.status !== 0) {
    fail("\nTidak bisa meminta password. Set KEYSTORE_PASSWORD (dan KEY_PASSWORD).");
  }
  return res.stdout;
}

// Dicek sebelum bump versi dan build, supaya salah keystore/password gagal di awal
function resolveSigning() {
  let keystore = flagValue("keystore");
  if (!keystore) fail(`Build release Android wajib --keystore=<path>\n${usage}`);
  // zsh tidak meng-expand ~ setelah "="
  keystore = path.resolve(keystore.replace(/^~(?=\/)/, process.env.HOME));
  if (!fs.existsSync(keystore)) fail(`Keystore tidak ditemukan: ${keystore}`);

  const alias = flagValue("key-alias") || "upload";
  const storePass =
    process.env.KEYSTORE_PASSWORD || askSecret("Password keystore: ");
  const env = {
    ...process.env,
    KEYSTORE_PASSWORD: storePass,
    KEY_PASSWORD: process.env.KEY_PASSWORD || storePass,
  };

  const check = spawnSync(
    "keytool",
    [
      "-certreq",
      "-keystore", keystore,
      "-alias", alias,
      "-storepass:env", "KEYSTORE_PASSWORD",
      "-keypass:env", "KEY_PASSWORD",
    ],
    { env, encoding: "utf8" },
  );
  if (check.status !== 0) {
    fail(`Keystore/alias/password tidak valid:\n${check.stdout || check.error}`);
  }
  return { keystore, alias, env };
}

// Gradle menandatangani release dengan debug key: buang, lalu sign dengan upload key
function signBundle(file, { keystore, alias, env }) {
  run("zip", ["-q", "-d", file, "META-INF/*"]);
  run(
    "jarsigner",
    [
      "-keystore", keystore,
      "-storepass:env", "KEYSTORE_PASSWORD",
      "-keypass:env", "KEY_PASSWORD",
      "-sigalg", "SHA256withRSA",
      "-digestalg", "SHA-256",
      file,
      alias,
    ],
    { env },
  );
  run("jarsigner", ["-verify", file]);
}

const signing =
  platform === "android" && env === "production" ? resolveSigning() : null;

const pkgPath = path.join(root, "package.json");
const pkgRaw = fs.readFileSync(pkgPath, "utf8");
const current = JSON.parse(pkgRaw).version;
let version = current;
if (bump !== "none") {
  version = bumpVersion(current, bump);
  fs.writeFileSync(
    pkgPath,
    pkgRaw.replace(/"version":\s*"[^"]+"/, `"version": "${version}"`),
  );
  console.log(`Versi: ${current} -> ${version} (${bump})`);
} else {
  console.log(`Versi: ${version} (tidak dinaikkan)`);
}

const ext = platform === "ios" ? "ipa" : env === "production" ? "aab" : "apk";
const outDir = path.join(root, "artifacts", env, platform);
const output = path.join(outDir, `${env}-${platform}-v${version}.${ext}`);
fs.mkdirSync(outDir, { recursive: true });

const prebuild = ["expo", "prebuild", "--platform", platform, "--no-install"];
if (flags.includes("--clean")) prebuild.push("--clean");
run("npx", prebuild);

if (platform === "android") {
  const task =
    env === "development"
      ? "assembleDebug"
      : env === "production"
        ? "bundleRelease"
        : "assembleRelease";
  run("./gradlew", [task], { cwd: path.join(root, "android") });

  const built =
    env === "development"
      ? "apk/debug/app-debug.apk"
      : env === "production"
        ? "bundle/release/app-release.aab"
        : "apk/release/app-release.apk";
  const builtPath = path.join(root, "android/app/build/outputs", built);
  if (signing) {
    // Nama sementara: AAB ber-debug-key tidak boleh tertinggal dengan nama rilis
    const tmp = `${output}.unsigned`;
    fs.copyFileSync(builtPath, tmp);
    signBundle(tmp, signing);
    fs.renameSync(tmp, output);
  } else {
    fs.copyFileSync(builtPath, output);
  }
} else {
  const iosDir = path.join(root, "ios");
  run("pod", ["install"], { cwd: iosDir });

  const workspace = fs
    .readdirSync(iosDir)
    .find((f) => f.endsWith(".xcworkspace"));
  if (!workspace) {
    console.error("Workspace iOS tidak ditemukan setelah pod install");
    process.exit(1);
  }
  const scheme = workspace.replace(".xcworkspace", "");
  const teamId = process.env.APPLE_TEAM_ID || fileEnv.APPLE_TEAM_ID;
  if (!teamId) {
    console.error("Set APPLE_TEAM_ID (team Apple Developer berbayar) untuk build iOS");
    process.exit(1);
  }
  const method =
    env === "production"
      ? "app-store-connect"
      : env === "preview"
        ? "release-testing"
        : "debugging";
  const archivePath = path.join(outDir, `${scheme}.xcarchive`);
  const exportDir = path.join(outDir, "export");
  const optionsPlist = path.join(outDir, "ExportOptions.plist");

  fs.writeFileSync(
    optionsPlist,
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>method</key><string>${method}</string>
    <key>teamID</key><string>${teamId}</string>
    <key>signingStyle</key><string>automatic</string>
</dict>
</plist>
`,
  );

  const sign = [`DEVELOPMENT_TEAM=${teamId}`];
  run("xcodebuild", [
    "archive",
    "-workspace",
    path.join(iosDir, workspace),
    "-scheme",
    scheme,
    "-configuration",
    env === "development" ? "Debug" : "Release",
    "-archivePath",
    archivePath,
    "-allowProvisioningUpdates",
    ...sign,
  ]);
  run("xcodebuild", [
    "-exportArchive",
    "-archivePath",
    archivePath,
    "-exportPath",
    exportDir,
    "-exportOptionsPlist",
    optionsPlist,
    "-allowProvisioningUpdates",
  ]);

  const ipa = fs.readdirSync(exportDir).find((f) => f.endsWith(".ipa"));
  if (!ipa) {
    console.error("File .ipa tidak ditemukan di hasil export");
    process.exit(1);
  }
  fs.copyFileSync(path.join(exportDir, ipa), output);
}

console.log(`\nSelesai: ${path.relative(root, output)}`);
