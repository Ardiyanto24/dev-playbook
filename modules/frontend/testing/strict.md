---
id: frontend/testing/strict
domain: frontend
group: testing
title: Testing Frontend Ketat (Vitest + Testing Library + Playwright E2E)
description: Cakupan penuh unit/component test, Playwright E2E alur kritis, uji keamanan sanitasi XSS, dan verifikasi aksesibilitas/offline
order: 72
conflicts:
  - frontend/testing/light
  - frontend/testing/standard
---

<!-- target: frontend -->
## Strategi Pengujian Frontend: Ketat (Unit + Component + Playwright E2E + Keamanan)

1. **Piramida Uji Frontend:**
   - **Unit & Component Tests (`Vitest` + `Testing Library`):** uji seluruh helper domain, skema Zod, form kritis, dan 3 state halaman (`loading`, `empty`, `error`) memakai query semantik aksesibel.
   - **E2E Tests (`Playwright`):** wajib mencakup alur bisnis kritis ujung-ke-ujung (login/logout, proteksi rute tanpa sesi, alur transaksi/form utama, dan perilaku mobile viewport <= 390px tanpa horizontal overflow).
2. **Uji Keamanan & Resiliensi Wajib:**
   - Jika memakai renderer konten (Markdown/rich text), wajib ada test regresi XSS dengan korpus payload berbahaya (`<script>`, `onerror=`, `javascript:` URL, SVG berbahaya) untuk membuktikan tidak ada eksekusi skrip.
   - Jika memakai mode offline/autosave, wajib ada uji Playwright simulasi jaringan putus -> simpan lokal -> pulih -> sinkronisasi ulang tanpa kehilangan data.
   - Gunakan locator aksesibel Playwright (`getByRole`, `getByLabel`) dan hindari `waitForTimeout` statis agar E2E tidak flaky.

<!-- checklist -->
- [ ] Alur kritis (auth guard, form/transaksi utama, tampilan mobile) terlindungi oleh Playwright E2E tanpa `waitForTimeout` statis
- [ ] Unit/component test mencakup 3 state wajib serta uji regresi keamanan XSS/offline bila fitur terkait aktif
- [ ] Seluruh test suite berjalan deterministik tanpa warning atau error console yang dibiarkan

<!-- target: git -->
## Gerbang CI Frontend (Level Ketat)

Workflow `.github/workflows/frontend.yml` (trigger `paths: ["frontend/**", "contracts/**"]`) wajib menjalankan:
- ESLint, `tsc --noEmit`, Vitest + Testing Library, dan production build (`pnpm build`).
- Playwright E2E pada alur kritis (melampirkan trace/screenshot artefak saat gagal agar mudah di-debug).
- Pemeriksaan statis keamanan (larangan `localStorage` token sesi, larangan `dangerouslySetInnerHTML` mentah di luar paket sanitizer).

<!-- checklist -->
- [ ] CI frontend memblokir merge PR bila lint, typecheck, Vitest, production build, atau Playwright E2E gagal
- [ ] Artefak trace/screenshot Playwright disimpan saat kegagalan CI untuk diagnosis cepat
