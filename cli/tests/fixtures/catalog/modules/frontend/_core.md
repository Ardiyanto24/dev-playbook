---
id: frontend/_core
domain: frontend
group: _core
title: Frontend Core
description: Standar inti frontend untuk pengujian fixture
order: 10
---

## Prinsip Inti Frontend

Gunakan `pnpm` sebagai package manager dan pastikan setiap halaman menangani state `loading`, `empty`, dan `error`.

<!-- checklist -->
- [ ] Seluruh halaman menampilkan state loading, empty, dan error
- [ ] Tidak ada HTML mentah tanpa sanitasi
