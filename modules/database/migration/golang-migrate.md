---
id: database/migration/golang-migrate
domain: database
group: migration
title: Migrasi SQL-First (golang-migrate)
description: Migrasi SQL berbasis pasangan file .up.sql/.down.sql memakai golang-migrate dengan disiplin forward-only di produksi dan penanganan dirty state
order: 62
conflicts:
  - database/migration/goose
  - database/migration/prisma-migrate
  - database/migration/dbmate
  - database/migration/typeorm-migration
---

<!-- target: database -->
## Migrasi Database: `golang-migrate`

1. **Penamaan & Pasangan File SQL:**
   - Simpan migrasi di `db/migrations/` berpasangan bernomor urut (`000001_init_users.up.sql` & `000001_init_users.down.sql`) memakai `migrate create -ext sql -dir db/migrations -seq <nama>`.
   - Setiap file `.up.sql` di produksi bersifat **forward-only**: jangan pernah mengedit file migrasi yang sudah diterapkan di staging/produksi; buat versi baru untuk koreksi.
   - Perubahan breaking memakai pola **expand-contract 3 tahap** agar tetap aman jika versi kode sebelumnya perlu di-rollback.
2. **Penanganan *Dirty State*:**
   - Jika migrasi gagal di tengah jalan, `golang-migrate` menandai tabel `schema_migrations` sebagai `dirty = true` dan menghentikan migrasi berikutnya.
   - Bungkus DDL yang mendukung transaksi dalam `BEGIN; ... COMMIT;` (kecuali `CREATE INDEX CONCURRENTLY`), inspeksi manual kondisi objek DB sebelum menjalankan `migrate force <version>`, lalu terapkan migrasi perbaikan.

<!-- checklist -->
- [ ] Seluruh file migrasi di `db/migrations/` mengikuti penamaan berurutan `.up.sql`/`.down.sql` dan bersifat forward-only di produksi
- [ ] Perubahan breaking memakai expand-contract 3 tahap dan prosedur pemulihan dirty state terdokumentasi

<!-- target: ops -->
## Eksekusi `golang-migrate` di CI & Deploy

- Jalankan `migrate -path db/migrations -database "$MIGRATION_DATABASE_URL" up` memakai role migrasi (`db_owner`) sebagai **langkah deploy terpisah** sebelum container aplikasi baru menerima trafik.
- Di CI, uji `migrate up` pada database kosong hingga versi terbaru (dan uji `down` hanya di lokal/CI, bukan untuk rollback produksi).

<!-- checklist -->
- [ ] Pipeline deploy mengeksekusi `migrate up` sebagai step terpisah sebelum rollout container baru
