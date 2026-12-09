---
id: database/access/node-kysely
domain: database
group: access
title: Node.js Kysely (Type-Safe SQL Query Builder)
description: Query builder SQL murni bertipe statis di TypeScript memakai Kysely tanpa magic ORM, dengan tipe tabel tergenerate dan transaksi eksplisit
order: 38
requires:
  - lang:node
conflicts:
  - database/access/go-sqlc
  - database/access/go-raw
  - database/access/go-gorm
  - database/access/go-ent
  - database/access/go-query-builder
  - database/access/node-prisma
  - database/access/node-drizzle
  - database/access/node-typeorm
---

<!-- target: database -->
## Lapisan Akses Data: Kysely (`DB` Interface & Migrasi SQL)

1. **Sinkronisasi Tipe `DB` dari Migrasi SQL:**
   - Kelola DDL sepenuhnya lewat file migrasi SQL (`goose`, `dbmate`, `golang-migrate`, atau migrator SQL Kysely) dan hasilkan interface `DB` TypeScript (mis. lewat `kysely-codegen`) atau jaga sinkronisasi eksplisit di `src/db/types.ts`.
   - Nama tabel dan kolom pada interface `DB` mengikuti `snake_case` persis sesuai database; gunakan `Generated<T>` dan `ColumnType<Select, Insert, Update>` secara akurat.

<!-- checklist -->
- [ ] Interface `DB` Kysely sinkron dengan skema migrasi SQL terbaru dan memakai `ColumnType`/`Generated` yang tepat

<!-- target: backend -->
## Integrasi Kysely di Backend Node.js

1. **Query Eksplisit, Transaksi & Graceful Shutdown:**
   - Inisialisasi satu instance `Kysely<DB>` singleton dan panggil `await db.destroy()` pada shutdown hook (`SIGTERM`).
   - Selalu pilih kolom spesifik dengan `.select(['id', 'email', 'created_at'])` (hindari `.selectAll()` pada tabel yang memuat kolom sensitif).
   - Bungkus mutasi multi-tabel menggunakan `await db.transaction().execute(async (trx) => { ... })` dan desain metode repository agar menerima `Kysely<DB> | Transaction<DB>`.
   - Saat memakai `` sql`...` ``, gunakan interpolasi parameter Kysely; **dilarang** memakai `sql.raw` dengan input eksternal.

<!-- checklist -->
- [ ] Instance `Kysely<DB>` diinisialisasi singleton dengan `db.destroy()` saat graceful shutdown
- [ ] Query tabel sensitif memakai `.select([...])` eksplisit, transaksi memakai `db.transaction().execute(...)`, dan tidak ada `sql.raw` dengan input pengguna
