---
name: nestjs-structure
description: Analyzes a NestJS repository and aligns it to best-practice structure, Use when the user asks for project structure best practices or how the current repo should be organized.
---

# NestJS Structure

## Goal
Membuat “best-practice map” struktur NestJS sesuai konvensi folder yang disepakati: `prisma/`, `src/config/`, `src/features/`, `src/helpers/`.

## What to look for
- Direktori:
  - `prisma/` sebagai Prisma workspace
  - `src/` sebagai app workspace
  - `src/config/` untuk module/service wiring third-party
  - `src/features/` untuk fitur aplikasi (feature modules)
  - `src/helpers/` untuk utilities bersama (pure helpers)
- Kelas NestJS:
  - `@Module(...)` (module)
  - `@Controller()` (controller)
  - `@Injectable()` (provider/service)
- Keterkaitan module:
  - `imports: [...]` / `controllers: [...]` / `providers: [...]` di dalam `@Module(...)`
- Entry point:
  - `main.ts` dan module root (`AppModule` atau argumen `NestFactory.create(...)`)

## Workflow
1. Detect the likely scan root:
   - Prefer `src/` and `prisma/` if present.
   - Otherwise use the workspace root (monorepo).
2. Find entry/root module:
   - Look for `main.ts` and identify the module passed to bootstrap.
   - Identify `AppModule` (or equivalent root module).
3. Discover modules:
   - Scan for `@Module(` occurrences under `src/`.
   - For each module, capture:
     - module class name
     - file path
     - `controllers`, `providers`, `imports` arrays (class identifiers)
4. Classify module file into best-practice bucket:
   - If file path starts with `src/config/`: classify as `config` (third-party wiring)
   - If file path starts with `src/features/`: classify as `feature`
   - If file path starts with `src/helpers/`: classify as `helper` (utilities; usually not `@Module`)
   - Otherwise: classify as `other` and suggest moving to one of the buckets
5. Resolve controller/provider identifiers (lightweight):
   - If identifiers exist in the repo, map them to their file paths.
   - If resolution fails, keep identifiers but mark unresolved.
6. Validate folder “compliance”:
   - `prisma/` exists?
   - `src/config/` has any `*.module.ts` or `*.service.ts` referencing third-party packages?
   - `src/features/` contains subfolders with feature modules/controllers/providers?
   - `src/helpers/` contains shared non-Nest utilities (no `@Controller` / `@Module`)?
7. Produce output:
   - Show the expected tree and the actual tree (pruned).
   - Show module map summary, grouped by bucket.

## Output format
Use this format (keep it concise):

```text
Best-practice structure
- prisma/
- src/
  - config/
  - features/
  - helpers/

Actual (pruned) tree
- prisma/ (...files)
- src/
  - config/ (...files)
  - features/
    - <feature>/
      - <files>
  - helpers/ (...files)

Compliance
- prisma: <OK|MISSING>
- src/config: <OK|MISSING|EMPTY>
- src/features: <OK|MISSING|EMPTY>
- src/helpers: <OK|MISSING|EMPTY>

Modules map (grouped)
- config
  - <ModuleClass> (<path>)
    controllers: [...]
    providers: [...]
    imports: [...]
- feature
  - <ModuleClass> (<path>)
    controllers: [...]
    providers: [...]
    imports: [...]
- other
  - <ModuleClass> (<path>) // suggestion: move to config/features
```

## Clarifying questions (only if needed)
- “Root folder to scan” if the repo is a monorepo or uses a non-standard structure.
- “Use `src/` only?” if source is mixed with `dist/`/generated output.

