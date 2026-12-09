---
id: ops/_core
domain: ops
group: _core
title: Ops Core
description: Standar inti operasional untuk pengujian fixture
order: 10
---

## Prinsip Inti Operasional

Gunakan image container non-root, pin versi image tanpa tag `:latest`, dan jalankan healthcheck sebelum trafik masuk.

<!-- checklist -->
- [ ] Tidak ada tag :latest pada konfigurasi produksi
