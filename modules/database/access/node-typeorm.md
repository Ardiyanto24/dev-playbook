---
id: database/access/node-typeorm
domain: database
group: access
title: Node.js TypeORM
description: Akses data TypeScript berbasis Data Mapper TypeORM di NestJS dengan synchronize=false wajib, proyeksi kolom aman, dan QueryRunner transaksi
order: 37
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
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: TypeORM Entities & Disiplin Skema

1. **Wajib `synchronize: false` di Semua Lingkungan:**
   - **Garis merah produksi:** `synchronize` **wajib `false`** pada konfigurasi `DataSource` (jangan pernah menyalakan auto-sync skema di staging atau produksi karena berisiko melakukan `DROP COLUMN` tak terduga).
   - Petakan entitas ke nama tabel jamak dan kolom `snake_case` secara eksplisit (`@Entity('order_items')`, `@Column({ name: 'created_at', type: 'timestamptz' })`), definisikan `@Index(...)` pada FK/query utama, dan hindari tipe `float`/`double` untuk uang.
   - Tandai kolom rahasia (mis. `passwordHash`, `secretEnc`) dengan `@Column({ select: false })` agar tidak terambil secara default.

<!-- checklist -->
- [ ] Konfigurasi `DataSource` TypeORM menyetel `synchronize: false` secara tegas di semua environment
- [ ] Entitas memetakan nama tabel/kolom `snake_case`, mendefinisikan indeks eksplisit, dan menandai kolom rahasia dengan `select: false`

<!-- target: backend -->
## Integrasi TypeORM (Data Mapper) di Backend Node.js

1. **Data Mapper + Transaksi Terkontrol:**
   - Gunakan pola **Data Mapper** (repository terinjeksi di lapisan persistence/repository, **bukan** Active Record `BaseEntity`) dan petakan entitas TypeORM ke DTO/domain bersih sebelum keluar dari service.
   - Gunakan `dataSource.transaction(async (manager) => { ... })` untuk operasi multi-tabel atomik dan hindari N+1 (gunakan `QueryBuilder` dengan `leftJoinAndSelect` atau `relations` terukur, bukan `eager: true` global yang membebani setiap query).
   - Pada `QueryBuilder`, selalu pakai named parameters (`:id`, `{ id }`); dilarang menyusun klausa `where(...)` dengan string interpolation input pengguna.

<!-- checklist -->
- [ ] Menggunakan pola Data Mapper tanpa `eager: true` global dan seluruh `QueryBuilder` memakai named parameters
- [ ] Mutasi lintas tabel dibungkus `dataSource.transaction(...)` dan error DB (`23505`/`23503`) dipetakan ke domain error
