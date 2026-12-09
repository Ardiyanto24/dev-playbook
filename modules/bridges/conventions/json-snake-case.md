---
id: bridges/conventions/json-snake-case
domain: bridge
group: conventions
title: Konvensi Key JSON snake_case
description: Seluruh payload JSON request, response, dan query param menggunakan snake_case konsisten dengan kolom database
order: 65
conflicts:
  - bridges/conventions/json-camel-case
---

<!-- target: frontend -->
## Konvensi Payload JSON: `snake_case` (Frontend)

1. **Konsistensi DTO API:**
   - Tipe DTO request/response API di `src/lib/api/` mengikuti key `snake_case` persis sesuai kontrak backend (contoh: `created_at`, `user_id`, `next_cursor`, `total_amount`).
   - Jika komponen UI internal memakai props `camelCase`, lakukan pemetaan eksplisit hanya di adapter `src/lib/api/` atau gunakan tipe DTO `snake_case` secara konsisten pada boundary API; hindari mencampur `snake_case` dan `camelCase` pada satu payload yang sama.

<!-- checklist -->
- [ ] Payload request/response API dan query parameter konsisten memakai `snake_case` tanpa campuran `camelCase`

<!-- target: backend -->
## Konvensi Payload JSON: `snake_case` (Backend)

1. **Tag Serialisasi Seragam:**
   - Seluruh struct JSON tag (Go `json:"created_at"`) atau serializer DTO (Node) wajib memakai **`snake_case`**, selaras dengan penamaan kolom database dan spesifikasi `application/problem+json` (`request_id`, `next_cursor`).
   - Semua timestamp dikirim dalam format **RFC 3339 UTC** (`2026-01-01T00:00:00Z`) dan ID UUID/bigint log dikirim sebagai string untuk menghindari kehilangan presisi integer 64-bit di JavaScript.

<!-- checklist -->
- [ ] Seluruh field JSON request/response, query param, dan error payload memakai `snake_case` serta waktu RFC 3339 UTC
