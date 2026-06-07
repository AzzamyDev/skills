---
name: react-native-project-guideline
description: Provides a React Native project creation guideline based on this project's patterns, including src structure, per-feature zustand state management, NativeWind styling, hybrid environment setup, multi-client Axios configuration, and standard utils/validation/response folders. Use when the user asks to set up a new project, scaffold React Native architecture, or standardize structure and build workflow.
disable-model-invocation: true
---

# React Native Project Guideline

## Goal

Use this guideline to create or refactor a React Native project with patterns consistent with this codebase.

## Required Stack

- Framework: Expo + Expo Router
- State management: Zustand (per-feature store)
- Styling: NativeWind
- Validation: Zod + React Hook Form
- API: Axios (multi-client per domain API)
- UI feedback: `@azzamydev/react-native-toast`
- Overlay interaction: `@gorhom/bottom-sheet`

## Scope

Focus on `src/` only. Do not modify native folders (`android/`, `ios/`) unless explicitly requested.

## Recommended `src/` Folder Structure

```txt
src/
  app/
  components/
  hooks/
  services/
    api/
      clients/
      interceptors/
  stores/
    <feature>/
  utils/
  validation/
  response/
    dto/
    mappers/
  types/
```

## Implementation Rules

1. **Zustand per-feature**
   - One store per domain/feature.
   - Avoid one large global store.
   - Separate state, actions, and selectors for better testability.

2. **NativeWind**
   - Prefer `className` for styling.
   - Use consistent tokens/utilities and avoid repetitive inline styles.

3. **Environment config (hybrid)**
   - Use `EXPO_PUBLIC_*` for client-safe values.
   - Use `app.config.*` + `expo-constants` for runtime config requiring environment branching.
   - Do not hardcode URLs/API keys in feature files.

4. **Axios multi-client**
   - Create separate clients per API domain in `services/api/clients/`.
   - Each client should define its own baseURL, timeout, and interceptors based on domain needs.
   - Keep error normalization in interceptors for consistent feature-level usage.

5. **utils / validation / response**
   - `utils/`: pure helpers (no business side effects).
   - `validation/`: Zod schemas per form/feature, wired with React Hook Form resolver.
   - `response/dto`: raw payload types from API.
   - `response/mappers`: map DTOs into domain/view models so UI does not depend on raw API response.

6. **Required dependency: toast**
   - Use `@azzamydev/react-native-toast` for global success/error/warning feedback.
   - Avoid native `Alert` for repeated non-critical feedback.
   - Trigger toasts from action/handler layer (not from pure mapper/utility layer).

7. **Required dependency: bottom sheet**
   - Use `@gorhom/bottom-sheet` for filters, action lists, or short forms from the bottom.
   - Avoid custom manual modal implementations when bottom sheet interaction fits.
   - Keep bottom-sheet content as stateless as possible; keep main state in store/parent screen.

## Feature Development Checklist

- [ ] Add a new store in `stores/<feature>/` (if feature-level global state is needed).
- [ ] Add a Zod schema in `validation/` for feature inputs/forms.
- [ ] Add DTO + mapper in `response/` for new endpoints.
- [ ] Use the proper domain Axios client (do not request directly from UI components).
- [ ] Use `@azzamydev/react-native-toast` for action result feedback (success/error).
- [ ] Consider `@gorhom/bottom-sheet` for action/filter panels instead of custom modals.
- [ ] Avoid heavy business logic inside screen components.

## Build & Check Scripts

Use these scripts to validate build flow:

```bash
npm run build:dev
npm run build:preview
npm run build:prod
npm run build:dev:ios
npm run build:preview:ios
npm run build:prod:ios
```

## `app.config.js` Pattern

Use this structure pattern for Expo config:

- Keep base app identity fields in `expo` root: `name`, `slug`, `version`, `scheme`, `orientation`.
- Define asset paths in config, not inline in feature code.
- Keep platform-specific identifiers in `ios.bundleIdentifier` and `android.package`.
- Keep environment-derived runtime values in `expo.extra` and read from `process.env`.
- Keep plugin config centralized in `plugins` (for example `expo-router`, `expo-font`, `expo-build-properties`).

Minimum pattern:

```js
export default {
  expo: {
    name: "App Name",
    slug: "app-slug",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./src/assets/images/app-icon.png",
    scheme: "app-scheme",
    splash: {
      image: "./src/assets/images/splash-icon-light.png",
      resizeMode: "contain",
    },
    ios: {
      bundleIdentifier: "com.example.app",
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./src/assets/images/adaptive-icon.png",
      },
      package: "com.example.app",
    },
    extra: {
      apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
      appVariant: process.env.APP_VARIANT,
    },
  },
};
```

## Required Asset Files

These assets are mandatory and must exist before release build:

- App logo/icon: `src/assets/images/app-icon.png`
- Android adaptive icon foreground: `src/assets/images/adaptive-icon.png`
- Splash icon/image: `src/assets/images/splash-icon-light.png`

Rules:

- Asset file names should be stable and referenced from `app.config.js`.
- Do not hardcode temporary or per-feature asset paths into Expo config.
- If an asset path changes, update `app.config.js` in the same commit.

## Required Build Helper

- Ensure `scripts/build-helper.js` exists to orchestrate environment/platform builds.
- If it does not exist, create it before adding `build:*` scripts in `package.json`.
- Build scripts must point to this helper:
  - `node scripts/build-helper.js development android`
  - `node scripts/build-helper.js preview android`
  - `node scripts/build-helper.js production android`
  - `node scripts/build-helper.js development ios`
  - `node scripts/build-helper.js preview ios`
  - `node scripts/build-helper.js production ios`

Minimum `scripts/build-helper.js` template:

```js
#!/usr/bin/env node
const { spawnSync } = require("node:child_process");

const [env, platform] = process.argv.slice(2);

if (!env || !platform) {
  console.error("Usage: node scripts/build-helper.js <environment> <platform>");
  process.exit(1);
}

const profileByEnv = {
  development: "development",
  preview: "preview",
  production: "production",
};

const profile = profileByEnv[env];
if (!profile) {
  console.error(`Invalid environment: ${env}`);
  process.exit(1);
}

if (!["android", "ios"].includes(platform)) {
  console.error(`Invalid platform: ${platform}`);
  process.exit(1);
}

const args = ["build", "--platform", platform, "--profile", profile, "--non-interactive"];
const run = spawnSync("eas", args, { stdio: "inherit", shell: true });

process.exit(run.status ?? 1);
```

## Quality Gate Before Merge

- Type/lint must pass.
- Unit tests must pass.

## Constraints

- This skill is **manual only** (used when explicitly invoked).
- Do not produce multiple architecture alternatives; provide one consistent implementation path.
