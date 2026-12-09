---
id: database/access/go-gorm
domain: database
group: access
title: Go GORM
description: Akses data Go berbasis GORM dengan larangan AutoMigrate di produksi, proteksi N+1, pemisahan model DB vs domain, dan transaksi eksplisit
order: 33
requires:
  - lang:go
conflicts:
  - database/access/go-sqlc
  - database/access/go-raw
  - database/access/go-ent
  - database/access/go-query-builder
  - database/access/node-prisma
  - database/access/node-drizzle
  - database/access/node-typeorm
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: GORM (Disiplin Skema)

1. **Larangan Keras `AutoMigrate` di Produksi:**
   - **Dilarang keras** memanggil `db.AutoMigrate(...)` saat startup di staging atau produksi; seluruh perubahan tabel, indeks, constraint, dan tipe data wajib melalui file migrasi SQL berversi (`goose` / `golang-migrate` / `dbmate`).
   - Definisikan nama tabel jamak (`TableName()`) dan tag kolom `snake_case` eksplisit di struct model persistence agar sinkron 100% dengan migrasi SQL.

<!-- checklist -->
- [ ] `db.AutoMigrate` tidak pernah dijalankan di staging atau produksi (seluruh DDL memakai file migrasi berversi)
- [ ] Model persistence GORM memetakan nama tabel dan kolom `snake_case` secara eksplisit

<!-- target: backend -->
## Integrasi GORM di Backend Go

1. **Pemisahan Model Persistence & Pencegahan N+1:**
   - Isolasi struct bertag `gorm:"..."` hanya di paket `repository` dan petakan ke entitas domain bersih sebelum dikembalikan ke service (jangan meloloskan struct GORM langsung ke respons JSON handler).
   - Selalu gunakan `db.WithContext(ctx)` pada setiap operasi dan gunakan `Select(...)` eksplisit agar field sensitif tidak ikut terambil atau tertimpa tak sengaja (`Updates(struct)` mengabaikan zero-value; gunakan `Select("col1", "col2").Updates(...)` saat mengubah boolean/angka ke `false`/`0`).
   - Cegah N+1 dengan `Preload` / `Joins` terukur, bukan query GORM di dalam loop.
2. **Transaksi & Error Mapping:**
   - Bungkus mutasi lintas tabel menggunakan `db.WithContext(ctx).Transaction(func(tx *gorm.DB) error { ... })` dan petakan `errors.Is(err, gorm.ErrRecordNotFound)` serta `gorm.ErrDuplicatedKey` (`TranslateError: true`) ke domain error di repository.

<!-- checklist -->
- [ ] Setiap query GORM memakai `WithContext(ctx)`, `Select(...)` eksplisit saat update/baca data sensitif, dan bebas pola N+1 dalam loop
- [ ] Struct bertag `gorm:"..."` terisolasi di lapisan repository dan error GORM dipetakan ke domain error via `TranslateError: true`
- [ ] Mutasi multi-tabel dibungkus dalam `db.Transaction(...)`
