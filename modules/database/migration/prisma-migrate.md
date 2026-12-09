---
id: database/migration/prisma-migrate
domain: database
group: migration
title: Migrasi ORM-Driven (Prisma Migrate)
description: Migrasi skema terkelola berbasis Prisma Migrate (migrate dev di lokal, migrate deploy terpisah di produksi, expand-contract 3 tahap)
order: 61
requires:
  - database/access/node-prisma
conflicts:
  - database/migration/goose
  - database/migration/golang-migrate
  - database/migration/dbmate
  - database/migration/typeorm-migration
---

<!-- target: database -->
## Migrasi Database: Prisma Migrate

1. **Disiplin Pengembangan & Review SQL:**
   - Di lingkungan lokal gunakan `pnpm prisma migrate dev --name <deskripsi_singkat>` dan **selalu review** file `migration.sql` yang dihasilkan sebelum di-commit (tambahkan constraint `CHECK`, partial index, atau penyesuaian SQL khusus secara eksplisit di file `migration.sql` bila tidak terwakili oleh sintaks Prisma).
   - **Dilarang keras** menggunakan `prisma db push` di lingkungan staging atau produksi, dan dilarang mengedit file migrasi yang sudah pernah diterapkan.
2. **Pola Expand-Contract 3 Tahap:**
   - Untuk penghapusan/rename kolom berisiko di produksi, pecah menjadi 3 migrasi terpisah: (1) tambah kolom baru & kompatibilitas ganda, (2) backfill data & pindah pembacaan ke kolom baru, (3) hapus kolom lama pada rilis berikutnya agar rollback aplikasi tetap aman.

<!-- checklist -->
- [ ] Setiap file `migration.sql` hasil Prisma Migrate telah ditinjau manual dan di-commit (tanpa penggunaan `prisma db push` di staging/prod)
- [ ] Perubahan skema breaking mengikuti pola expand-contract 3 tahap agar tetap backward-compatible saat rollback

<!-- target: ops -->
## Eksekusi `prisma migrate deploy` Saat Deploy

- Jalankan `pnpm prisma migrate deploy` sebagai **langkah deploy terpisah** sebelum container aplikasi versi baru menerima trafik (bukan di dalam proses runtime utama).
- Gunakan `DIRECT_URL` (koneksi langsung tanpa transaction pooler) untuk migrasi jika runtime aplikasi memakai PgBouncer/pooler.

<!-- checklist -->
- [ ] Pipeline deploy menjalankan `prisma migrate deploy` terpisah sebelum rollout container aplikasi baru
