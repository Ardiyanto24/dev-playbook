---
id: frontend/framework/native-web
domain: frontend
group: framework
title: Native HTML / CSS / JS (Vanilla Modular)
description: Frontend tanpa framework React/JSX memakai ES Modules standar, Web Components opsional, dan struktur Atomic non-JSX
order: 22
conflicts:
  - frontend/framework/nextjs
  - frontend/framework/react-vite
---

## Framework Frontend: Native HTML / CSS / JS (Modular Tanpa JSX)

Cocok untuk antarmuka sangat ringan, situs statis cepat, atau perangkat berdaya rendah tanpa runtime framework besar:

1. **Struktur Atomic Design Non-JSX:**
   ```text
   frontend/
   ├── pages/ (atau public/*.html)     # Entry HTML semantik per rute
   ├── src/
   │   ├── styles/
   │   │   ├── tokens.css              # Design tokens CSS custom properties
   │   │   └── base.css                # Reset & tipografi dasar
   │   ├── components/
   │   │   ├── atoms/{component-name}/
   │   │   │   ├── {component-name}.css
   │   │   │   └── {component-name}.js # ES module / Custom Element ringan
   │   │   ├── molecules/shared/{component-name}/
   │   │   ├── organisms/{route-name}/{section-name}/
   │   │   └── templates/{route-name}-template/
   │   ├── lib/api/                    # Wrapper fetch & pemetaan problem+json
   │   └── utils/
   ```
2. **Keamanan DOM & Anti-XSS Wajib:**
   - **Garis merah keamanan:** dilarang keras menggunakan `innerHTML`, `outerHTML`, atau `document.write` untuk merender string dari input pengguna maupun respons API. Gunakan `textContent`, `document.createElement`, atau `<template>` cloning untuk membangun DOM secara aman.
   - Pisahkan perilaku JavaScript ke file ES Module (`<script type="module">`) dengan *event delegation* yang bersih; dilarang menaruh inline event handler (`onclick="..."`) di markup HTML agar kebijakan CSP ketat dapat diterapkan.
   - Seluruh halaman tetap menampilkan 3 state eksplisit (`loading`, `empty`, `error`), mendukung navigasi keyboard penuh, dan memakai semantic HTML (`<header>`, `<nav>`, `<main>`, `<footer>`, `<button>`, `<a href>`).

<!-- checklist -->
- [ ] Struktur file mengikuti Atomic Design modular non-JSX dengan ES Modules (`type="module"`) tanpa inline event handler HTML
- [ ] Pembaruan DOM dari data eksternal hanya memakai `textContent`/`createElement`/`<template>` tanpa `innerHTML` mentah
- [ ] Setiap tampilan data menangani state `loading`, `empty`, dan `error` serta lolos aksesibilitas keyboard dasar
