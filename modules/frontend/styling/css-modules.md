---
id: frontend/styling/css-modules
domain: frontend
group: styling
title: CSS Modules
description: Styling scoped per komponen dengan pasangan .module.css di dalam folder komponen dan token CSS global terpusat
order: 40
---

## Styling: CSS Modules

1. **Pasangan Folder-per-Komponen + `.module.css`:**
   - Setiap komponen di keempat level Atomic Design (`atoms`, `molecules`, `organisms`, `templates`) memiliki file `{ComponentName}.module.css` sejajar dengan `{ComponentName}.tsx` di dalam foldernya sendiri.
   - Pengecualian hanya untuk wrapper logika murni tanpa markup visual atau komponen yang 100% memakai class primitif UI bersama (folder komponen tetap wajib, sertakan komentar singkat alasan tanpa `.module.css`).
2. **Token Global & Larangan Bocor Scope:**
   - Definisikan design tokens (warna, tipografi, radius, elevasi, spacing) sebagai CSS Custom Properties (`--color-*`, `--space-*`, `--radius-*`) di satu file global (`globals.css` / `tokens.css`).
   - **Dilarang** menaruh `*.module.css` di folder routing (`src/app/**` atau `src/pages/**`) dan **dilarang** membuat satu `.module.css` raksasa yang diimpor oleh banyak komponen berbeda.
   - Hindari `!important` dan hindari inline `style={{ ... }}` kecuali untuk nilai dinamis yang benar-benar dihitung saat runtime (mis. lebar progress bar atau koordinat posisi).

<!-- checklist -->
- [ ] Setiap komponen visual memiliki pasangan `{ComponentName}.module.css` di foldernya sendiri
- [ ] Design tokens didefinisikan terpusat sebagai CSS Custom Properties di file global tanpa duplikasi nilai warna/spacing acak
- [ ] Tidak ada file `*.module.css` di folder routing dan tidak ada satu file CSS Module besar lintas komponen
