---
id: frontend/framework/spa-mini
domain: frontend
group: framework
title: SPA Mini
description: Framework SPA klien mini tanpa BFF
order: 21
provides:
  - fe:react
conflicts:
  - frontend/framework/next-mini
---

## Struktur SPA Mini

Pisahkan routing klien dari lapisan akses API dan hindari menyimpan rahasia di bundle browser.

<!-- checklist -->
- [ ] Tidak ada secret pada variabel lingkungan publik klien
