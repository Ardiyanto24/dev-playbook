---
id: frontend/testing/standard
domain: frontend
group: testing
title: Testing Frontend Standar (Vitest + Testing Library)
description: Unit test logika dan component test berbasis perilaku pengguna memakai Vitest + React Testing Library
order: 71
conflicts:
  - frontend/testing/light
  - frontend/testing/strict
---

<!-- target: frontend -->
## Strategi Pengujian Frontend: Standar (Vitest + Testing Library)

1. **Uji Perilaku Pengguna, Bukan Detail Implementasi:**
   - Gunakan **Vitest + React Testing Library + `@testing-library/user-event`** untuk menguji form kritis, navigasi, dan organism interaktif.
   - Cari elemen memakai query semantik aksesibel (`getByRole`, `getByLabelText`, `getByText`) untuk sekaligus memverifikasi aksesibilitas; hindari bergantung pada nama class CSS atau `data-testid` kecuali tidak ada peran semantik yang tepat.
   - Verifikasi seluruh 3 state wajib (`loading`, `empty`, `error`) serta respons sukses dan validasi form (termasuk mapping error 422 dari server) dengan mock jaringan terisolasi (`MSW` atau mock adapter API).
   - Pastikan tidak ada warning `act(...)` atau error console tak terduga saat test suite berjalan.

<!-- checklist -->
- [ ] Komponen interaktif dan form kritis teruji dengan Vitest + Testing Library memakai query semantik (`getByRole`/`getByLabelText`)
- [ ] State `loading`, `empty`, `error`, dan validasi form terverifikasi oleh test tanpa warning/error console

<!-- target: git -->
## Gerbang CI Frontend (Level Standar)

Workflow `.github/workflows/frontend.yml` (trigger `paths: ["frontend/**", "contracts/**"]`) wajib menjalankan:
- ESLint, `tsc --noEmit`, Vitest + Testing Library, dan production build (`pnpm build`).
- Pemeriksaan kebersihan keamanan statis (memastikan tidak ada penggunaan `localStorage` untuk token sesi bila memakai cookie `HttpOnly` dan tidak ada `dangerouslySetInnerHTML` tak tersanitasi).

<!-- checklist -->
- [ ] CI frontend menjalankan lint, typecheck, Vitest + Testing Library, dan build produksi sebagai syarat wajib merge PR
