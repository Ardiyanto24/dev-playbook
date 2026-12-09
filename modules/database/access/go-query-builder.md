---
id: database/access/go-query-builder
domain: database
group: access
title: Go Query Builder (Squirrel / Jet)
description: Penyusunan query SQL dinamis yang aman dan terstruktur di Go menggunakan Squirrel atau Jet tanpa raw string concatenation
order: 35
requires:
  - lang:go
conflicts:
  - database/access/go-sqlc
  - database/access/go-raw
  - database/access/go-gorm
  - database/access/go-ent
  - database/access/node-prisma
  - database/access/node-drizzle
  - database/access/node-typeorm
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: Query Builder (`Squirrel` / `Jet`)

1. **Parameterisasi Penuh & Anti SQL Injection:**
   - Gunakan placeholder sesuai driver (`sq.StatementBuilder.PlaceholderFormat(sq.Dollar)` untuk PostgreSQL atau `sq.Question` untuk SQLite) atau ekspresi bertipe pada `go-jet`.
   - **Garis merah keamanan:** dilarang memasukkan input pengguna mentah ke `sq.Expr(...)`, nama kolom `OrderBy(...)`, atau nama tabel. Untuk filter/sort dinamis dari query parameter API, petakan input melalui *allowlist* `map`/`switch` ke konstanta kolom yang sah.
   - Sebutkan daftar kolom eksplisit pada setiap `.Select(...)` (hindari `SELECT *`).

<!-- checklist -->
- [ ] Placeholder format cocok dengan engine DB (`Dollar` untuk Postgres, `Question` untuk SQLite) dan tidak ada `SELECT *`
- [ ] Semua kolom `ORDER BY` dan filter dinamis melalui allowlist eksplisit tanpa interpolasi input pengguna ke `Expr`

<!-- target: backend -->
## Pola Repository Query Builder di Backend Go

1. **Transaksi, Resource Cleanup & Pengujian SQL:**
   - Abstraksikan eksekutor (`DBTX` interface yang dipenuhi oleh `*pgxpool.Pool`/`*sql.DB` maupun `pgx.Tx`/`*sql.Tx`) sehingga fungsi builder repository dapat berjalan identik di dalam maupun di luar transaksi.
   - Selalu gunakan metode `*Context`, tutup `defer rows.Close()`, periksa `rows.Err()`, dan petakan error not-found / constraint violation ke domain error.
   - Tulis unit test untuk cabang filter dinamis kompleks guna memverifikasi SQL dan jumlah argumen yang dihasilkan oleh `ToSql()` tepat.

<!-- checklist -->
- [ ] Repository menerima interface eksekutor `DBTX` agar kompatibel dengan pool dan transaksi serta selalu menutup `rows.Close()` + cek `rows.Err()`
- [ ] Cabang query filter dinamis kompleks memiliki unit test yang memverifikasi SQL dan parameter hasil builder
