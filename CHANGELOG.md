# Changelog

Semua perubahan penting pada repositori `dev-playbook` dicatat di dokumen ini mengikuti format [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) dan [Semantic Versioning](https://semver.org/).

## [1.2.0] - 2026-12-10

### Added
- **Checklist Diskusi Spesifikasi Proyek (`SPEC_CHECKLIST.md`):**
  - Panduan wawancara Tahap 1 untuk AI coding agent mencakup Produk/Kontrak, Backend, Bridges, Frontend, Database, Ops, dan Git.
  - Dihasilkan otomatis dari katalog 114 modul (`generateSpecChecklist`) sehingga setiap topik keputusan teknis (mis. Topologi Backend, Engine DB, Jalur Akses FE/BE, Secret Management) selalu memuat daftar opsi nyata terbaru beserta syarat kompatibilitasnya.
  - Terhubung langsung ke Tahap 2 (`PLAYBOOK_FORM.md` -> `init --config --dry-run` -> `init --config`).
- **Perintah CLI `dev-playbook kickoff`:** mengunduh `SPEC_CHECKLIST.md` dan `PLAYBOOK_FORM.md` (atau `--checklist-only`) ke proyek baru dalam satu perintah.
- **CI Drift Check:** `SPEC_CHECKLIST.md` ikut diperiksa sinkronisasinya di GitHub Actions CI.

## [1.1.0] - 2026-12-09

### Added
- **Formulir Pemilihan & Diskusi Awal (Auto-Generated dari Katalog):**
  - `PLAYBOOK_FORM.md` (formulir Markdown checklist `- [ ]` / `- [x]` lengkap dengan deskripsi opsi, syarat kompatibilitas, tabel preset, dan ruang catatan diskusi tim).
  - `playbook.form.yaml` (formulir YAML berkomentar penuh untuk developer dan otomasi).
  - `docs/index.html` (Web Form interaktif 1 file mandiri siap offline maupun GitHub Pages, dengan filter kompatibilitas real-time, mode terang/gelap, panel ringkasan file, unduh MD/YAML, dan salin perintah CLI).
- **Perintah & Flag CLI Baru:**
  - `dev-playbook form [--format md|yaml|web] [--preset <id>] [--out <path>] [--force]`.
  - `dev-playbook init --config <PLAYBOOK_FORM.md | playbook.form.yaml>` untuk mengompilasi langsung dari hasil formulir diskusi.
  - `dev-playbook init --dry-run` untuk memvalidasi kompatibilitas dan melihat pratinjau daftar file/modul tanpa menulis file ke disk.
- **CI Drift Check:** `pnpm generate-forms` otomatis dijalankan di GitHub Actions CI untuk memastikan `PLAYBOOK_FORM.md`, `playbook.form.yaml`, dan `docs/index.html` selalu sinkron dengan katalog modul.

## [1.0.0] - 2026-12-09

### Added
- **CLI Composer (`dev-playbook`)** siap dijalankan tanpa instalasi melalui `pnpm dlx github:Ardiyanto24/dev-playbook <command>` dengan bundle ESM `cli/dist/index.js` ber-shebang `#!/usr/bin/env node`:
  - `init`: wizard interaktif (`@clack/prompts`) dan mode non-interaktif (`--preset`, `--domains`, `--modules`, `--out`, `--prd`, `--yes`, `--force-agents`).
  - `update`: kompilasi ulang panduan dari `.guides.json` tanpa pernah mengubah `AGENTS.md`.
  - `reconfigure`: pembaruan pilihan domain/modul interaktif maupun via flag (`--add`, `--remove`, `--domains`, `--out`, `--yes`) tanpa menimpa `AGENTS.md`.
  - `list`: penelusuran preset dan modul terkelompok per domain/grup dengan dukungan `--domain` dan `--json`.
  - `validate`: validasi menyeluruh integritas katalog, referensi `requires`/`conflicts`/`auto_include`, resolusi preset, dan guard anti-kebocoran konteks proyek lama.
- **Core Engine teruji:**
  - Resolusi root paket independen dari CWD (`paths.ts`) dan skema Zod ketat (`schema.ts`).
  - Parser Markdown frontmatter, multi-target (`<!-- target: X -->`), dan ekstraktor `<!-- checklist -->` aman terhadap code fence (`parser.ts`).
  - Compatibility Resolver dengan capability tags (`provides`), validasi `requires`/`conflicts`, ekspansi `auto_include` berbatas `activeDomains` + deteksi siklus, dan penyaringan opsi dinamis untuk wizard (`resolver.ts`).
  - Compiler deterministik tanpa timestamp volatile dengan penomoran seksi otomatis (`## 1..N`), tautan lintas-panduan domain aktif, dan deduplikasi checklist gabungan (`compiler.ts`).
  - Generator output filesystem non-destruktif untuk `*_GUIDE.md`, `.guides.json`, dan `AGENTS.md` dari `templates/AGENTS.md.tmpl` (`generators.ts`).
- **Katalog Lengkap (114 Modul + 4 Preset):**
  - **Backend (17 modul):** `_core`, 5 framework (`go-nethttp`, `go-gin`, `go-echo`, `go-chi`, `node-nestjs`), 3 topologi (`monolith-layered`, `modular-monolith`, `microservices`), 2 pola kode (`three-layer`, `clean-architecture`), 3 level testing, dan 3 opsi monitoring.
  - **Bridges (20 modul):** `conventions/_core`, 4 jalur akses (`direct-api`, `bff`, `reverse-proxy`, `baas-direct`), 5 protokol (`rest-code-first`, `rest-contract-first`, `graphql`, `trpc`, `grpc-connect`), 4 opsi realtime (`none`, `polling`, `sse`, `websocket`), 4 transport auth (`db-session-cookie`, `jwt-cookie`, `jwt-bearer`, `managed-oauth-oidc`), dan 2 konvensi JSON (`snake_case`, `camelCase`).
  - **Database (38 modul):** `_core`, 3 engine (`postgres-vps`, `sqlite-local`, `supabase`), 9 lapisan akses data (5 Go + 4 Node), 3 isolasi akses (`single-role`, `multi-role`, `rls`), 2 tata letak skema (`single-schema`, `multi-schema`), 2 tenancy, 2 pola penghapusan, 5 tool migrasi, 2 strategi `updated_at`, 3 opsi cache/background jobs, 2 disiplin performa, dan 4 add-on (`connection-pooler`, `read-write-split`, `audit-log-ledger`, `column-encryption`).
  - **Frontend (25 modul):** `_core`, 3 framework (`nextjs`, `react-vite`, `native-web`), 4 topologi (`single-app`, `multi-app-monorepo`, `mfe-isolated`, `mfe-shared`), 2 styling (`css-modules`, `tailwind`), 4 state/form (`rsc-server-fetch`, `tanstack-query`, `rhf-zod`, `global-store`), 3 level testing, 4 target deploy (`docker`, `vps-direct`, `vercel`, `cloudflare`), dan 4 add-on (`single-locale`, `i18n`, `rich-content`, `offline-indexeddb`).
  - **Git (7 modul):** `_core`, 2 strategi branching (`main-staging`, `trunk-main`), 2 skala tim (`solo`, `multi-role`), dan 2 strategi versioning (`unified`, `scoped`).
  - **Ops (7 modul):** `_core`, 3 opsi reverse proxy (`caddy`, `nginx`, `none`), dan 3 level manajemen secret (`env-vps`, `platform-managed`, `secret-manager`).
  - **4 Preset Awal:** `go-nextjs-pg-monolith`, `go-vite-sqlite-lite`, `nextjs-supabase-mvp`, dan `nestjs-nextjs-pg`.
- **CI & Pengujian:** GitHub Actions workflow `.github/workflows/ci.yml` (`typecheck`, `test`, `validate`, `build`, `git diff --exit-code cli/dist`) serta 12 test suite Vitest termasuk matriks kompatibilitas 114 modul dan uji E2E binary CLI.
