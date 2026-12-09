---
id: bridges/conventions/_core
domain: bridge
group: _core
title: Bridge Conventions Core
description: Konvensi bersama BE dan FE untuk pengujian fixture
order: 15
---

<!-- target: frontend -->
## Konvensi Error dan Upload (Frontend)

Tangani respons `application/problem+json` secara konsisten dan gunakan Presigned URL untuk unggah berkas.

<!-- checklist -->
- [ ] Klien membaca pesan ramah tanpa menampilkan detail teknis error

<!-- target: backend -->
## Konvensi Error dan Upload (Backend)

Kembalikan format `application/problem+json` (RFC 9457) untuk semua kegagalan API dan sediakan endpoint Presigned URL.

<!-- checklist -->
- [ ] Semua error HTTP mengikuti format problem+json
