---
id: bridges/access/bff-mini
domain: bridge
group: access
title: BFF Mini
description: Pola komunikasi BFF lintas frontend, backend, dan ops
order: 30
requires:
  - fe:bff-capable
  - lang:go
---

<!-- target: frontend -->
## Komunikasi BFF di Frontend

Teruskan permintaan browser melalui Route Handler server tanpa mengekspos URL API privat ke klien.

<!-- checklist -->
- [ ] Tidak ada URL backend privat pada variabel NEXT_PUBLIC_

<!-- target: backend -->
## Verifikasi Permintaan BFF di Backend

Pastikan middleware hanya menerima permintaan dari layanan BFF terpercaya di jaringan privat.

<!-- checklist -->
- [ ] Middleware memverifikasi identitas layanan BFF

<!-- target: ops -->
## Isolasi Jaringan BFF di Ops

Jangan mempublikasikan port API backend ke internet publik; cukup ekspos layanan frontend via reverse proxy.

<!-- checklist -->
- [ ] Port API backend hanya mengikat jaringan internal container
