---
id: database/access/node-prisma
domain: database
group: access
title: Node.js Prisma ORM
description: Akses data type-safe di TypeScript/NestJS menggunakan Prisma Client dengan disiplin select eksplisit dan pencegahan N+1
order: 32
requires:
  - lang:node
conflicts:
  - database/access/go-sqlc
  - database/access/go-raw
  - database/access/go-gorm
  - database/access/go-ent
  - database/access/go-query-builder
  - database/access/node-drizzle
  - database/access/node-typeorm
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: Skema Prisma (`schema.prisma`)

1. **Sinkronisasi Konvensi SQL:**
   - Petakan model PascalCase Prisma ke nama tabel jamak `snake_case` via `@@map("order_items")` dan kolom via `@map("created_at")` agar skema DB tetap mematuhi konvensi `snake_case`.
   - Definisikan indeks pada setiap foreign key dan pola query utama (`@@index([userId, createdAt(sort: Desc)])`), serta unique constraint eksplisit (`@@unique([...])`).
   - Gunakan `@db.Timestamptz` untuk timestamp, `@db.Uuid` untuk UUID v7, dan `BigInt` / `Decimal` (bukan `Float`) untuk nilai uang.

<!-- checklist -->
- [ ] Model Prisma memetakan nama tabel jamak dan kolom `snake_case` via `@@map`/`@map` serta mendefinisikan indeks FK dan query utama
- [ ] Nilai uang di `schema.prisma` menggunakan `BigInt` atau `Decimal`, bukan `Float`

<!-- target: backend -->
## Integrasi Prisma Client di Backend Node.js

1. **Singleton Service & Graceful Shutdown:**
   - Bungkus `PrismaClient` dalam satu `PrismaService` yang memanggil `$connect()` saat startup dan `$disconnect()` pada `onModuleDestroy` / shutdown hook.
2. **Proyeksi Eksplisit & Anti N+1:**
   - Gunakan `select` eksplisit pada entitas yang memuat field sensitif (mis. `passwordHash`, token) agar tidak pernah bocor ke respons API.
   - Hindari query di dalam loop (`for ... await prisma...`); gunakan `include`/`select` relasi terukur, `findMany` dengan `in`, atau batch query.
   - Bungkus operasi mutasi atomik dengan `prisma.$transaction(async (tx) => { ... })` dan petakan kode error Prisma (`P2002` unique conflict, `P2025` record not found) ke domain error di lapisan repository.
   - Jika menggunakan `$queryRaw`, wajib pakai tagged template literal `` prisma.$queryRaw`...` ``; **dilarang** memakai `$queryRawUnsafe` dengan input pengguna.

<!-- checklist -->
- [ ] `PrismaService` diinisialisasi singleton dengan disconnect pada shutdown hook
- [ ] Query entitas sensitif memakai `select` eksplisit, transaksi memakai `$transaction`, dan error Prisma (`P2002`/`P2025`) dipetakan ke domain error
- [ ] Tidak ada pemakaian `$queryRawUnsafe` dengan input eksternal dan tidak ada pola query N+1 dalam loop
