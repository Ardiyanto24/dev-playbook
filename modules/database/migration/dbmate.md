---
id: database/migration/dbmate
domain: database
group: migration
title: Migrasi SQL-First (dbmate)
description: Tool migrasi SQL lintas-bahasa (Go/Node) berbasis dbmate dengan timestamp file, schema.sql snapshot opsional, dan eksekusi terpisah di deploy
order: 63
conflicts:
  - database/migration/goose
  - database/migration/prisma-migrate
  - database/migration/golang-migrate
  - database/migration/typeorm-migration
---

<!-- target: database -->
## Migrasi Database: `dbmate`

1. **Konvensi File & `schema.sql`:**
   - Simpan migrasi di `db/migrations/` berformat timestamp (`YYYYMMDDHHMMSS_<deskripsi>.sql`) dengan blok `-- migrate:up` dan `-- migrate:down` yang dihasilkan lewat `dbmate new <nama>`.
   - Gunakan `-- migrate:up transaction:false` hanya untuk statement yang tidak dapat berjalan dalam transaksi seperti `CREATE INDEX CONCURRENTLY` di PostgreSQL.
   - Jika `db/schema.sql` diaktifkan, commit `db/schema.sql` bersama PR migrasi agar struktur tabel lengkap mudah ditinjau dalam satu file.
   - Di staging/produksi, terapkan prinsip **forward-only** + **expand-contract 3 tahap** (jangan mengedit file migrasi lama yang sudah rilis).

<!-- checklist -->
- [ ] File migrasi di `db/migrations/` dibuat via `dbmate new` dengan blok `-- migrate:up`/`-- migrate:down` dan bersifat forward-only setelah rilis
- [ ] Perubahan breaking memakai pola expand-contract 3 tahap dan `transaction:false` hanya dipakai bila dibutuhkan (mis. `CONCURRENTLY`)

<!-- target: ops -->
## Eksekusi `dbmate` di CI & Deploy

- Jalankan `dbmate --no-dump-schema up` sebagai langkah deploy terpisah memakai kredensial migrasi sebelum container aplikasi versi baru menyala.
- Di CI, verifikasi `dbmate up` berjalan sukses dari database kosong (serta memastikan `db/schema.sql` bebas diff bila fitur dump diaktifkan).

<!-- checklist -->
- [ ] Pipeline deploy menjalankan `dbmate --no-dump-schema up` secara terpisah sebelum rollout aplikasi baru
