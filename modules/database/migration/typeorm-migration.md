---
id: database/migration/typeorm-migration
domain: database
group: migration
title: Migrasi ORM-Driven (TypeORM Migration)
description: Migrasi terkelola berbasis TypeORM CLI (migration:generate + review manual + migration:run terpisah sebelum app start)
order: 64
requires:
  - database/access/node-typeorm
conflicts:
  - database/migration/goose
  - database/migration/prisma-migrate
  - database/migration/golang-migrate
  - database/migration/dbmate
---

<!-- target: database -->
## Migrasi Database: TypeORM Migration

1. **Generate & Review Ketat:**
   - Hasilkan migrasi di lokal menggunakan `pnpm typeorm migration:generate src/db/migrations/<NamaMigrasi>` berdasarkan `DataSource` khusus CLI, lalu **wajib review** SQL di metode `up()` dan `down()` (periksa apakah TypeORM membuat `DROP` + `ADD` tidak disengaja saat rename kolom).
   - **Dilarang** mengandalkan `synchronize: true` atau `migrationsRun: true` di dalam bootstrap HTTP server produksi.
   - Gunakan pola **expand-contract 3 tahap** untuk perubahan breaking di produksi dan jangan pernah mengubah file migrasi yang sudah diterapkan.

<!-- checklist -->
- [ ] Seluruh file migrasi TypeORM ditinjau SQL-nya secara manual (tanpa `DROP` tak disengaja) dan `synchronize` selalu `false`
- [ ] Perubahan breaking mengikuti pola expand-contract 3 tahap dan file migrasi yang sudah rilis tidak diedit ulang

<!-- target: ops -->
## Eksekusi `typeorm migration:run` Saat Deploy

- Jalankan `pnpm typeorm migration:run` sebagai **step deploy terpisah** sebelum container NestJS/Node versi baru menerima trafik (setel `migrationsRun: false` di konfigurasi runtime aplikasi).

<!-- checklist -->
- [ ] Pipeline deploy mengeksekusi `typeorm migration:run` sebagai step terpisah sebelum rollout container aplikasi baru (`migrationsRun: false` di runtime)
