---
id: frontend/testing/light
domain: frontend
group: testing
title: Testing Frontend Ringan (MVP)
description: Unit test terfokus pada utility kritis, validasi skema Zod, dan parser/adapter API untuk iterasi cepat MVP
order: 70
conflicts:
  - frontend/testing/standard
  - frontend/testing/strict
---

<!-- target: frontend -->
## Strategi Pengujian Frontend: Ringan (MVP)

1. **Cakupan Prioritas:**
   - Tulis unit test (`Vitest`) untuk logika non-trivial: skema validasi Zod, pemformatan uang/tanggal/cursor, adapter klien API (`application/problem+json` error mapping), serta state helper kritis.
   - Setiap perbaikan bug UI/logika wajib disertai 1 regression test sebelum dianggap selesai.
   - Pastikan `pnpm typecheck` (`tsc --noEmit`) dan linter (ESLint) bersih 0 error sebelum setiap commit.

<!-- checklist -->
- [ ] Utility kritis, validasi Zod, dan error mapper API terlindungi unit test Vitest
- [ ] `pnpm typecheck` dan ESLint lulus bersih tanpa error atau `@ts-ignore` baru

<!-- target: git -->
## Gerbang CI Frontend (Level Ringan)

Workflow `.github/workflows/frontend.yml` (trigger `paths: ["frontend/**"]`) wajib menjalankan `pnpm typecheck`, linter, `pnpm test` (Vitest), dan `pnpm build` pada setiap PR.

<!-- checklist -->
- [ ] CI frontend menjalankan typecheck, lint, unit test, dan production build pada setiap PR yang mengubah `frontend/**`
