---
id: frontend/topology/multi-app-monorepo
domain: frontend
group: topology
title: Multi-App Monorepo (pnpm Workspace)
description: Beberapa aplikasi frontend independen dalam satu pnpm workspace dengan batas paket bersama (packages/*) yang ketat dan terukur
order: 31
conflicts:
  - frontend/topology/single-app
  - frontend/topology/mfe-isolated
  - frontend/topology/mfe-shared
---

## Topologi Frontend: Multi-App Monorepo (`apps/*` + `packages/*`)

Digunakan ketika beberapa aplikasi/host berbeda (mis. `apps/web`, `apps/portal`, `apps/admin`, `apps/auth`) membutuhkan isolasi bundle dan cookie, namun tetap berbagi primitif inti tertentu:

```text
frontend/                                # pnpm workspace (+ Turborepo opsional)
├── apps/
│   ├── web/                             # Aplikasi publik / pengguna utama
│   ├── portal/                          # Portal operasional / mitra
│   └── admin/                           # Panel administrasi
└── packages/
    ├── ui/                              # Primitif UI generik & design tokens
    ├── api-client/                      # Klien API tergenerate dari contracts/ (dilarang edit manual)
    ├── auth-session/                    # Helper sesi, guard host, CSRF Origin check
    └── config/                          # Preset tsconfig, ESLint, Tailwind bersama
```

**Aturan batas isolasi wajib:**
1. **Dilarang Total Import Antar-Aplikasi:** `apps/web` dilarang mengimpor file apa pun dari `apps/admin` atau `apps/portal`, dan sebaliknya. Setiap app wajib memiliki `package.json`, `tsconfig.json`, konfigurasi build, dan `.env.example` sendiri agar dapat dibangun dan di-deploy secara independen.
2. **Batas Ketat `packages/*`:** hanya primitif UI generik, kontrak API tergenerate, helper keamanan/sesi lintas-app, dan preset config yang boleh berada di `packages/`. **Dilarang** menaruh organism/halaman bisnis spesifik satu app ke dalam `packages/ui`.
3. **Penjaga Host & Rute:** setiap app menolak rute milik app lain dengan `404` dan hanya memakai cookie *host-only* (`__Host-*`) agar sesi antar subdomain tidak saling bocor.

<!-- checklist -->
- [ ] Tidak ada impor langsung antar aplikasi di dalam `frontend/apps/*` dan setiap app dapat di-build independen
- [ ] `frontend/packages/*` hanya berisi primitif UI generik, kontrak API tergenerate, helper auth bersama, dan config preset (bebas logika bisnis spesifik 1 app)
- [ ] Setiap app menolak rute di luar cakupannya dan menjaga isolasi cookie/sesi per host
