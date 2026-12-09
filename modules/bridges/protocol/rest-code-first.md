---
id: bridges/protocol/rest-code-first
domain: bridge
group: protocol
title: REST JSON (Code-First)
description: API REST JSON dengan implementasi kode sebagai sumber utama ditambah dokumentasi/validasi skema ringan
order: 55
conflicts:
  - bridges/protocol/rest-contract-first
  - bridges/protocol/graphql
  - bridges/protocol/trpc
  - bridges/protocol/grpc-connect
---

<!-- target: frontend -->
## Protokol API: REST JSON (Code-First) di Frontend

1. **Tipe & Validasi Respons di Boundary Klien:**
   - Kelompokkan pemanggilan endpoint per domain di `src/lib/api/{module}.ts` dengan tipe TypeScript eksplisit (hindari `any` pada payload respons).
   - Validasi respons endpoint kritis (pembayaran, profil auth, konfigurasi) dengan skema Zod di klien bila perubahan backend rawan menyebabkan drift diam-diam.
   - Kirim header `Idempotency-Key` (UUID v4/v7 per aksi user) untuk operasi mutasi non-idempoten seperti checkout atau pembuatan transaksi.

<!-- checklist -->
- [ ] Seluruh pemanggilan REST terpusat di `src/lib/api/{module}.ts` dengan tipe eksplisit tanpa `any`
- [ ] Operasi mutasi kritis mengirim header `Idempotency-Key`

<!-- target: backend -->
## Protokol API: REST JSON (Code-First) di Backend

1. **Desain Endpoint REST Konsisten:**
   - Gunakan versioning path `/v1/...`, kata benda jamak untuk resource (`/v1/orders`, `/v1/users/{id}`), dan HTTP method serta status code semantik (`200 OK`, `201 Created`, `204 No Content`, `400/422` validasi, `401`, `403`, `404`, `409 Conflict`).
   - Dukung header `Idempotency-Key` pada endpoint mutasi kritis agar retry jaringan tidak menciptakan duplikasi transaksi.
   - Dokumentasikan perubahan breaking atau field baru pada deskripsi PR (atau ekspor Swagger/OpenAPI otomatis bila memakai NestJS/Swagger) agar frontend langsung mendapat kontrak terbaru.

<!-- checklist -->
- [ ] Endpoint REST memakai prefix `/v1`, penamaan resource konsisten, dan status HTTP semantik
- [ ] Endpoint mutasi kritis mendukung `Idempotency-Key` dan perubahan payload didokumentasikan pada PR
