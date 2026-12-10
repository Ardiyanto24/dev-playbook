# `dev-playbook`

**EN:** Modular multi-stack engineering playbook & Node.js/TypeScript CLI composer that generates clean, stack-specific technical guides (`FRONTEND_GUIDE.md`, `BACKEND_GUIDE.md`, `DATABASE_GUIDE.md`, `GIT_GUIDE.md`, `OPS_GUIDE.md`) for AI coding agents — with zero context leakage across projects.

**ID:** Katalog panduan teknis modular lintas-stack (`frontend`, `backend`, `database`, `git`, `ops`, plus modul lintas-domain `bridges`) beserta **Node.js/TypeScript CLI Composer** untuk AI coding agent. Daripada menyalin-edit panduan proyek lama yang rawan *context leakage*, `dev-playbook` mengompilasi pilihan stack atau preset Anda menjadi 1 sampai 5 dokumen `*_GUIDE.md` yang deterministik, ramping, dan saling sinkron di proyek target.

## Mengapa `dev-playbook`? / Why `dev-playbook`?

- **Tanpa duplikasi PRD:** Standar teknis dihasilkan ke `docs/guide/*_GUIDE.md`; konteks bisnis dan spesifikasi fitur tetap di PRD/Spec proyek masing-masing dan ditautkan melalui satu file tipis `AGENTS.md` di root proyek.
- **Cross-Domain Bridges:** Satu pilihan arsitektur (mis. BFF, Reverse Proxy Same-Origin, OpenAPI Contract-First, River Queue, Vercel/Cloudflare deploy) otomatis menyinkronkan aturan yang sesuai di semua panduan terdampak (`FRONTEND_GUIDE.md`, `BACKEND_GUIDE.md`, `DATABASE_GUIDE.md`, `GIT_GUIDE.md`, `OPS_GUIDE.md`).
- **Kompatibilitas Dinamis:** Mesin resolver dengan capability tags (`provides`, `requires`, `conflicts`, `auto_include`) mencegah kombinasi yang bertabrakan (mis. Go + Prisma, SQLite + RLS, React+Vite + BFF).
- **Deterministik & Non-Destruktif:** Output bebas timestamp volatile (tidak menimbulkan git diff palsu), dan perintah `update` maupun `reconfigure` **tidak pernah menimpa `AGENTS.md`**.

---

## Alur 2 Tahap untuk Proyek Baru (Diskusi Spec -> Kompilasi Aturan)

Agar arsitektur proyek matang sebelum menulis kode, mulai proyek baru dengan **2 tahap**:

### Tahap 1: Unduh Checklist Diskusi Spec untuk AI Agent
Unduh [SPEC_CHECKLIST.md](./SPEC_CHECKLIST.md) (beserta `PLAYBOOK_FORM.md`) ke folder proyek baru lewat 1 perintah:

```bash
pnpm dlx github:Ardiyanto24/dev-playbook kickoff
```

Lalu minta AI coding agent di proyek Anda:
> *"Baca `SPEC_CHECKLIST.md` dan pandu saya berdiskusi bertahap per domain (Produk, Backend, Bridges, Frontend, Database, Ops, Git) untuk menyusun dokumen spec proyek ini."*

`SPEC_CHECKLIST.md` sudah memuat seluruh topik spec yang wajib didefinisikan beserta **daftar lengkap opsi modul `dev-playbook` dan syarat kompatibilitasnya** (di-generate otomatis dari katalog 114 modul).

### Tahap 2: Petakan Spec ke Form & Kompilasi Panduan Teknis
Setelah seluruh keputusan di dokumen spec berstatus `[Putusan]`, AI atau Anda mencentang `- [x]` pada [PLAYBOOK_FORM.md](./PLAYBOOK_FORM.md) (atau pilih secara visual di [Web Form `dev-playbook`](https://ardiyanto24.github.io/dev-playbook/) / [docs/index.html](./docs/index.html)), lalu jalankan:

```bash
# Pratinjau kombinasi & daftar file tanpa menulis file apa pun
pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md --dry-run

# Kompilasi panduan teknis final (docs/guide/*_GUIDE.md + AGENTS.md + .guides.json)
pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md
```

*(Tersedia juga format YAML di [playbook.form.yaml](./playbook.form.yaml) dan perintah `dev-playbook form --format yaml|web`.)*

---

## Penggunaan Cepat (`pnpm dlx`)

Prasyarat: **Node.js >= 20** dan **`pnpm`**.

```bash
# Inisialisasi interaktif (wizard pilih preset atau custom)
pnpm dlx github:Ardiyanto24/dev-playbook init

# Inisialisasi non-interaktif dengan preset
pnpm dlx github:Ardiyanto24/dev-playbook init --preset go-nextjs-pg-monolith --yes

# Inisialisasi proyek parsial (mis. frontend-only) dengan folder output khusus
pnpm dlx github:Ardiyanto24/dev-playbook init \
  --domains frontend,git \
  --modules frontend/framework/nextjs,frontend/topology/single-app,frontend/styling/tailwind,git/branching/trunk-main,git/team/solo,git/versioning/unified \
  --out docs/guide \
  --yes

# Perbarui *_GUIDE.md dari .guides.json tanpa menyentuh AGENTS.md
pnpm dlx github:Ardiyanto24/dev-playbook update

# Ubah pilihan modul/domain proyek lama secara interaktif atau via flag
pnpm dlx github:Ardiyanto24/dev-playbook reconfigure
pnpm dlx github:Ardiyanto24/dev-playbook reconfigure --add database/addons/audit-log-ledger --yes

# Lihat katalog preset & modul
pnpm dlx github:Ardiyanto24/dev-playbook list
pnpm dlx github:Ardiyanto24/dev-playbook list --domain bridge --json
```

---

## Daftar Perintah CLI

| Perintah | Deskripsi | Flag Utama |
|---|---|---|
| `kickoff` | Mengunduh `SPEC_CHECKLIST.md` dan `PLAYBOOK_FORM.md` ke proyek baru sebagai panduan diskusi spec Tahap 1 bersama AI agent | `--out-dir <dir>`, `--preset <id>`, `--checklist-only`, `--guide-out <dir>`, `--prd <path>`, `--force` |
| `form` | Membuat formulir awal `PLAYBOOK_FORM.md`, `playbook.form.yaml`, atau HTML mandiri untuk memilih kombinasi aturan | `--format <md\|yaml\|web>`, `--preset <id>`, `--out <path>`, `--guide-out <dir>`, `--prd <path>`, `--force` |
| `init` | Membuat `*_GUIDE.md`, `.guides.json`, dan `AGENTS.md` (hanya jika belum ada) | `--config <file>`, `--dry-run`, `--preset <id>`, `--domains <csv>`, `--modules <csv>`, `--out <dir>`, `--prd <path>`, `--yes`, `--force-agents` |
| `update` | Mengompilasi ulang seluruh panduan aktif dari `.guides.json` menggunakan katalog terbaru (**tidak menyentuh `AGENTS.md`**) | `--catalog <dir>` |
| `reconfigure` | Memuat pilihan dari `.guides.json`, mengubah domain/modul, lalu mengompilasi ulang panduan (**tidak menyentuh `AGENTS.md`**) | `--add <csv>`, `--remove <csv>`, `--domains <csv>`, `--out <dir>`, `--yes` |
| `list` | Menampilkan daftar preset dan modul per domain/grup | `--domain <domain\|bridge>`, `--json` |
| `validate` | Memvalidasi integritas katalog (frontmatter, ID unik, `_core`, referensi, resolusi preset, dan guard anti-kebocoran) | `--json`, `--catalog <dir>` |

---

## 4 Preset Siap Pakai

| Preset ID | Domain Aktif | Stack Utama |
|---|---|---|
| `go-nextjs-pg-monolith` | 5 domain (`frontend`, `backend`, `database`, `git`, `ops`) | Go Echo, Modular Monolith, 3-Layer, Next.js BFF, Tailwind + CSS Modules, OpenAPI Contract-First, DB Session Cookie, `snake_case`, Postgres VPS Multi-Role/Multi-Schema, `sqlc`, `goose`, River, Caddy |
| `go-vite-sqlite-lite` | 5 domain | Go Chi, Monolith Klasik, 3-Layer, React + Vite Direct API, Tailwind, JWT Bearer, `snake_case`, SQLite WAL, raw SQL, `goose`, Caddy, MVP ringan |
| `nextjs-supabase-mvp` | 4 domain (`frontend`, `database`, `git`, `ops`) | Next.js App Router, Tailwind, RSC + RHF/Zod, BaaS Direct SDK, Managed Auth/OAuth, Supabase + RLS, Vercel (otomatis `auto_include` `ops/secrets/platform-managed`) |
| `nestjs-nextjs-pg` | 5 domain | NestJS Modular Monolith, 3-Layer, Prisma + Prisma Migrate, Next.js + Reverse Proxy Same-Origin (`/api/*`) via Nginx, JWT Cookie, `camelCase`, Postgres VPS, Redis/Valkey, Sentry |

---

## Struktur Output pada Proyek Target

```text
my-project/
├── AGENTS.md                        # Pintu masuk agent (dibuat sekali saat init, tidak ditimpa saat update)
├── .guides.json                     # Manifest versi katalog, outDir, domain aktif, dan daftar modul
└── docs/
    └── guide/                       # Default outDir (dapat diubah via --out)
        ├── FRONTEND_GUIDE.md        # Hanya domain yang aktif
        ├── BACKEND_GUIDE.md
        ├── DATABASE_GUIDE.md
        ├── GIT_GUIDE.md
        └── OPS_GUIDE.md
```

---

## Struktur Repositori `dev-playbook`

Total katalog saat ini: **114 modul** (`backend: 17`, `bridge: 20`, `database: 38`, `frontend: 25`, `git: 7`, `ops: 7`) + **4 preset**.

```text
dev-playbook/
├── cli/
│   ├── dist/index.js                # Committed ESM bundle (wajib agar pnpm dlx github:... jalan di pnpm v10+)
│   ├── src/
│   │   ├── index.ts                 # Entry point Commander CLI
│   │   ├── core/                    # paths, schema, parser, catalog, resolver, compiler, generators, validator
│   │   ├── ui/                      # format, wizard (@clack/prompts)
│   │   └── commands/                # init, update, reconfigure, list, validate
│   └── tests/                       # Unit, E2E CLI, preset E2E, & 114-module compatibility matrix
├── modules/                         # 114 file modul Markdown (backend, bridges, database, frontend, git, ops)
├── presets/                         # 4 file preset YAML
├── templates/
│   └── AGENTS.md.tmpl               # Template AGENTS.md tipis
└── .github/workflows/ci.yml         # CI: typecheck, test, validate, build, & drift-check cli/dist
```

---

## Panduan Menambah Modul atau Preset Baru

### 1. Menambah Modul Baru (`modules/<domain>/<group>/<slug>.md`)

Setiap file modul wajib memiliki YAML frontmatter yang lolos `ModuleFrontmatterSchema`:

```yaml
---
id: backend/framework/go-fiber
domain: backend                      # frontend | backend | database | git | ops | bridge
group: framework
title: Go + Fiber
description: HTTP layer berbasis Fiber yang terisolasi dari service bisnis
order: 25
provides:
  - lang:go                          # Opsional: capability tags untuk compatibility resolver
requires: []                         # Opsional: daftar ID modul atau capability tag
conflicts:
  - backend/framework/go-echo        # Pastikan konflik ditambahkan simetris di kedua sisi
auto_include: []                     # Opsional: ID modul yang otomatis ikut bila domainnya aktif
---
```

- **Modul domain biasa:** tulis heading `## Judul` (penomoran otomatis saat kompilasi) dan akhiri dengan blok `<!-- checklist -->` berisi minimal 2 butir `- [ ] ...`.
- **Modul bridge atau lintas-domain:** pisahkan konten per dokumen target memakai `<!-- target: frontend|backend|database|git|ops -->` dengan `<!-- checklist -->` di masing-masing target.

### 2. Menambah Preset Baru (`presets/<slug>.yaml`)

```yaml
id: my-stack-preset
title: Judul Preset
description: Ringkasan singkat komposisi stack
domains:
  - frontend
  - backend
  - database
  - git
  - ops
modules:
  - backend/framework/go-echo
  - frontend/framework/nextjs
```

### 3. Verifikasi Lokal Sebelum Commit

```bash
pnpm install
pnpm typecheck
pnpm validate
pnpm test
pnpm build
pnpm generate-forms
```

---

## Versioning & Rilis

- Ikuti **Semantic Versioning (`MAJOR.MINOR.PATCH`)** di `package.json` dan catat perubahan di [CHANGELOG.md](./CHANGELOG.md).
- Setiap perubahan pada `cli/src/**` wajib menjalankan `pnpm build` dan men-commit pembaruan `cli/dist/index.js` agar `pnpm dlx github:Ardiyanto24/dev-playbook` langsung bekerja tanpa build script di pnpm v10+ (diverifikasi otomatis oleh CI lewat `git diff --exit-code cli/dist`).
- Rilis ditandai dengan annotated git tag (`git tag -a v1.0.0 -m "Release v1.0.0"`).
