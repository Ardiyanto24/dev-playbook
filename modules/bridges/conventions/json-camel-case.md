---
id: bridges/conventions/json-camel-case
domain: bridge
group: conventions
title: Konvensi Key JSON camelCase
description: Seluruh payload JSON request dan response API menggunakan camelCase idiomatik TypeScript/JavaScript
order: 66
conflicts:
  - bridges/conventions/json-snake-case
---

<!-- target: frontend -->
## Konvensi Payload JSON: `camelCase` (Frontend)

1. **Keselarasan Langsung dengan TypeScript:**
   - Seluruh DTO request dan response API menggunakan `camelCase` (`createdAt`, `userId`, `nextCursor`, `totalAmount`) sehingga konsisten langsung dengan properti TypeScript di frontend tanpa adapter transformasi kunci tambahan.
   - Tetap pastikan nilai timestamp berupa string ISO-8601/RFC 3339 UTC dan angka ID 64-bit (jika `bigint`) dikirim sebagai string.

<!-- checklist -->
- [ ] Seluruh payload request/response API di klien TypeScript konsisten memakai `camelCase`

<!-- target: backend -->
## Konvensi Payload JSON: `camelCase` (Backend)

1. **Pemetaan Eksplisit DB (`snake_case`) -> API (`camelCase`):**
   - Kolom database tetap menggunakan `snake_case` (`created_at`), sementara DTO respons HTTP dan validasi input API menggunakan `camelCase` (`createdAt`).
   - Lakukan pemetaan secara eksplisit di lapisan DTO/serializer (atau mapping `@map` di Prisma/ORM) agar nama kolom internal DB tidak bocor mentah dan penamaan field JSON tetap 100% seragam di semua endpoint.
   - Kirim timestamp dalam format **RFC 3339 UTC** dan konversi `bigint` ke string sebelum serialisasi JSON.

<!-- checklist -->
- [ ] Seluruh DTO request/response API konsisten memakai `camelCase`, terpisah bersih dari kolom `snake_case` database
- [ ] Nilai `bigint` diserialisasi aman sebagai string dan seluruh waktu memakai format RFC 3339 UTC
