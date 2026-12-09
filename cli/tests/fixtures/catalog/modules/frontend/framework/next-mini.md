---
id: frontend/framework/next-mini
domain: frontend
group: framework
title: Next Mini
description: Framework SSR mini dengan kemampuan BFF
order: 20
provides:
  - fe:react
  - fe:bff-capable
conflicts:
  - frontend/framework/spa-mini
auto_include:
  - ops/secrets/platform-mini
---

## Struktur Next Mini

Gunakan Server Components sebagai default dan batasi komponen klien di level leaf.

<!-- checklist -->
- [ ] Direktif use client hanya dipakai di komponen interaktif
