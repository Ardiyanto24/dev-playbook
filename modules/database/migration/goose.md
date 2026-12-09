---
id: database/migration/goose
domain: database
group: migration
title: Migrasi SQL-First (goose)
description: Migrasi skema SQL murni berbasis goose (forward-only, expand-contract 3 tahap, dieksekusi terpisah sebelum app start)
order: 60
conflicts:
  - database/migration/prisma-migrate
  - database/migration/golang-migrate
  - database/migration/dbmate
  - database/migration/typeorm-migration
---

<!-- target: database -->
## Migrasi Database: `goose` (SQL-First)

1. **Konvensi File & Forward-Only:**
   - Simpan seluruh migrasi di `db/migrations/` dengan penomoran berurutan dan tujuan spesifik (contoh: `00001_init_users.sql`, `00002_add_orders_index.sql`).
   - File migrasi yang sudah dirilis ke staging/produksi **dilarang keras** diedit ulang; selalu buat file migrasi baru untuk koreksi (*forward-only*).
   - Bungkus blok fungsi, trigger, atau `DO $$ ... $$` dengan `-- +goose StatementBegin` dan `-- +goose StatementEnd`.
   - Untuk pembuatan indeks pada tabel besar di PostgreSQL produksi tanpa mengunci tulis, gunakan `-- +goose NO TRANSACTION` dikombinasikan dengan `CREATE INDEX CONCURRENTLY`.
2. **Pola Expand-Contract (3 Tahap untuk Perubahan Breaking):**
   - Perubahan rename/drop kolom atau perubahan tipe di produksi wajib dipecah menjadi 3 rilis terpisah: **(1) Expand** (tambah kolom/tabel baru yang nullable/kompatibel) -> **(2) Migrate/Backfill** (kode menulis ganda & backfill data lama) -> **(3) Contract** (hapus kolom lama setelah kode baru stabil di produksi).

<!-- checklist -->
- [ ] Seluruh migrasi `goose` berada di `db/migrations/`, bernomor urut, dan bersifat forward-only (tidak mengedit file migrasi yang sudah dirilis)
- [ ] Blok PL/pgSQL dibungkus `-- +goose StatementBegin`/`StatementEnd` dan perubahan breaking memakai pola expand-contract 3 tahap

<!-- target: ops -->
## Eksekusi Migrasi `goose` Saat Deploy

- Jalankan `goose up` memakai kredensial migrasi (`db_owner`) sebagai **langkah deploy terpisah sebelum container aplikasi baru dinyalakan**.
- **Dilarang** menempelkan eksekusi migrasi di dalam startup binary HTTP server (`cmd/api`) agar beberapa instance tidak saling balapan migrasi dan role runtime tetap bebas izin DDL.

<!-- checklist -->
- [ ] Pipeline deploy menjalankan `goose up` sebagai langkah terpisah sebelum rollout container aplikasi baru
