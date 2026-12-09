---
id: frontend/topology/single-app
domain: frontend
group: topology
title: Single App
description: Satu aplikasi frontend terpadu di dalam folder frontend/ pada monorepo tanpa overhead multi-app workspace
order: 30
conflicts:
  - frontend/topology/multi-app-monorepo
  - frontend/topology/mfe-isolated
  - frontend/topology/mfe-shared
---

## Topologi Frontend: Single App

Seluruh halaman aplikasi berada di satu proyek `frontend/` yang ringkas dan mudah dikelola:

```text
frontend/
├── src/
│   ├── app/ (atau pages/)       # Routing layer
│   ├── components/              # Atomic Design (atoms, molecules, organisms, templates)
│   ├── hooks/
│   ├── lib/api/                 # Klien API terpusat
│   ├── types/
│   └── utils/
├── public/
├── package.json
├── tsconfig.json                # strict: true
└── .env.example
```

**Aturan batas internal:**
- Gunakan path alias `@/*` menuju `src/*` agar import tetap stabil saat komponen dipromosikan ke `shared/`.
- Pisahkan area publik vs area terautentikasi (mis. dashboard/admin) menggunakan route group atau layout terpisah + code-splitting agar kode halaman admin tidak terunduh di halaman publik bila tidak diperlukan.
- Hindari membuat folder `packages/` prematur selama masih hanya ada 1 aplikasi frontend.

<!-- checklist -->
- [ ] Seluruh kode frontend terorganisasi rapi di bawah `frontend/src/` dengan TypeScript `strict: true` dan path alias `@/*`
- [ ] Area publik dan area terproteksi dipisahkan lewat route group/layout yang jelas tanpa abstraksi multi-app yang tidak perlu
