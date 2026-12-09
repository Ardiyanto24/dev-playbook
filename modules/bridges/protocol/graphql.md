---
id: bridges/protocol/graphql
domain: bridge
group: protocol
title: GraphQL (Schema + DataLoader + Codegen)
description: API GraphQL bertipe ketat dengan DataLoader anti N+1, pembatasan kedalaman/kompleksitas query, dan codegen klien
order: 57
conflicts:
  - bridges/protocol/rest-code-first
  - bridges/protocol/rest-contract-first
  - bridges/protocol/trpc
  - bridges/protocol/grpc-connect
---

<!-- target: frontend -->
## Protokol API: GraphQL di Frontend

1. **Codegen Klien Wajib (`graphql-codegen`):**
   - Simpan dokumen operasi (`.graphql` atau `graphql(...)` typed document) berdekatan dengan fitur/domain, lalu generate tipe TypeScript melalui `graphql-codegen`. **Dilarang** mengetik ulang tipe respons GraphQL secara manual atau memakai `any`.
   - Minta hanya field yang benar-benar dirender oleh tampilan terkait (*minimal selection set*); gunakan GraphQL Fragments agar tiap organism mendeklarasikan kebutuhan datanya sendiri.
   - Tangani error `errors[]` GraphQL dan `extensions.code` secara terpusat di klien (Apollo / urql / TanStack Query) tanpa menampilkan pesan internal ke pengguna.

<!-- checklist -->
- [ ] Seluruh query/mutasi memakai tipe hasil `graphql-codegen` tanpa edit manual dan hanya meminta field yang dibutuhkan
- [ ] Penanganan `errors[].extensions.code` terpusat tanpa membocorkan pesan teknis ke UI

<!-- target: backend -->
## Protokol API: GraphQL di Backend

1. **Anti N+1 Wajib dengan DataLoader:**
   - Setiap field resolver yang memuat relasi lintas baris **wajib** memakai **DataLoader per-request** (batching + per-request cache) agar daftar berisi 50 item tidak mengeksekusi 51 query SQL.
   - Jaga resolver setipis handler HTTP: autentikasi/otorisasi per field/operasi, validasi argumen, lalu delegasikan logika bisnis ke service layer.
2. **Keamanan & Batas Query Produksi:**
   - Wajib pasang pembatasan **Query Depth Limit** (mis. maks kedalaman 6–8), **Query Complexity / Cost Limit**, batas ukuran body, dan **nonaktifkan Introspection** di lingkungan produksi.
   - Kembalikan error bisnis terstruktur lewat `extensions.code` (mis. `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_FAILED`) dan sembunyikan stack trace serta error SQL pada error internal.
   - Seluruh daftar besar memakai paginasi eksplisit (Relay Cursor Connections `edges`/`pageInfo` atau limit wajib dengan batas maksimum).

<!-- checklist -->
- [ ] Resolver relasi menggunakan DataLoader per-request untuk mencegah query N+1
- [ ] Query depth limit, complexity limit, dan penonaktifan introspection aktif di konfigurasi produksi
- [ ] Error GraphQL menggunakan `extensions.code` stabil tanpa membocorkan stack trace atau raw DB error

<!-- target: git -->
## Verifikasi Skema GraphQL di CI

- Simpan sumber skema (`contracts/graphql/*.graphql` atau schema snapshot ter-commit) di repositori dan jalankan pemeriksaan breaking-change skema (`graphql-inspector`) serta verifikasi drift codegen (`git diff --exit-code`) di CI pada setiap PR yang menyentuh skema.

<!-- checklist -->
- [ ] CI memeriksa breaking change skema GraphQL dan memastikan hasil codegen klien/server bebas diff yang belum di-commit
