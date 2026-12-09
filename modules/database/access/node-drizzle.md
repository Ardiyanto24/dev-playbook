---
id: database/access/node-drizzle
domain: database
group: access
title: Node.js Drizzle ORM
description: Lapisan akses data TypeScript SQL-like ringan dan type-safe memakai Drizzle ORM dengan migrasi eksplisit dan proyeksi kolom ketat
order: 36
requires:
  - lang:node
conflicts:
  - database/access/go-sqlc
  - database/access/go-raw
  - database/access/go-gorm
  - database/access/go-ent
  - database/access/go-query-builder
  - database/access/node-prisma
  - database/access/node-typeorm
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: Drizzle Schema & Migrasi Eksplisit

1. **Definisi Skema `snake_case` & Migrasi SQL:**
   - Pecah definisi tabel Drizzle per domain (`src/db/schema/{module}.ts`) memakai nama tabel jamak dan kolom `snake_case` (`timestamp("created_at", { withTimezone: true })`, `uuid("id")`, `bigint("amount_cents", { mode: "bigint" })` atau `numeric`), lengkap dengan `index(...)` dan `uniqueIndex(...)` eksplisit.
   - Hasilkan file SQL migrasi berversi dengan `drizzle-kit generate` dan commit seluruh file migrasi; **dilarang** menjalankan `drizzle-kit push` terhadap staging atau produksi.

<!-- checklist -->
- [ ] Skema Drizzle memakai nama tabel/kolom `snake_case`, indeks FK eksplisit, dan bebas `drizzle-kit push` di staging/produksi
- [ ] Seluruh file SQL migrasi hasil `drizzle-kit generate` ditinjau dan di-commit ke Git

<!-- target: backend -->
## Integrasi Drizzle ORM di Backend Node.js

1. **Query Type-Safe, Transaksi & Parameterisasi:**
   - Gunakan `db.select({ id: users.id, email: users.email })` eksplisit pada entitas sensitif agar `passwordHash` atau token tidak pernah ikut terbaca secara default.
   - Gunakan `await db.transaction(async (tx) => { ... })` untuk mutasi atomik lintas tabel dan teruskan `tx` ke metode repository terkait.
   - Saat memakai helper `` sql`...` ``, selalu sisipkan variabel melalui parameter template literal Drizzle; **dilarang** memakai `sql.raw(...)` dengan input eksternal.
   - Petakan driver error unik/FK (`23505`/`23503`) menjadi domain error bersih di lapisan repository.

<!-- checklist -->
- [ ] Query entitas sensitif memakai proyeksi kolom eksplisit dan mutasi multi-tabel memakai `db.transaction`
- [ ] Tidak ada pemakaian `sql.raw(...)` dengan input pengguna dan error constraint DB dipetakan ke domain error
