---
id: database/access/go-raw
domain: database
group: access
title: Go Raw SQL (pgx / database/sql)
description: Akses data SQL eksplisit ringan memakai database/sql atau pgx langsung di lapisan repository Go
order: 31
requires:
  - lang:go
conflicts:
  - database/access/go-sqlc
  - database/access/go-gorm
  - database/access/go-ent
  - database/access/go-query-builder
  - database/access/node-prisma
  - database/access/node-drizzle
  - database/access/node-typeorm
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: Raw SQL Eksplisit

1. **Query Bersih & Aman:**
   - Tulis seluruh query SQL secara eksplisit dengan daftar kolom tetap (hindari `SELECT *`) dan gunakan placeholder parameter (`?` untuk SQLite atau `$1, $2` untuk PostgreSQL).
   - **Garis merah keamanan:** dilarang keras menyisipkan input pengguna ke string SQL (`fmt.Sprintf` / `+`). Untuk `ORDER BY` dinamis, petakan input melalui *allowlist* `switch` ke konstanta kolom aman.

<!-- checklist -->
- [ ] Seluruh query SQL memakai placeholder parameter dan kolom eksplisit (tanpa `SELECT *` atau konkatenasi input)

<!-- target: backend -->
## Pola Repository Raw SQL di Backend Go

1. **Disiplin Resource & Error:**
   - Selalu panggil `defer rows.Close()` setelah mengecek error `QueryContext`, dan periksa `rows.Err()` setelah loop `rows.Next()` selesai.
   - Gunakan `QueryRowContext` / `ExecContext` dengan `ctx` dari request agar pembatalan klien menghentikan query segera.
   - Bungkus helper transaksi `RunInTx(ctx, fn)` agar pola `BeginTx` -> `defer tx.Rollback()` -> `tx.Commit()` konsisten di semua service tanpa boilerplate berulang.
   - Petakan `sql.ErrNoRows` / `pgx.ErrNoRows` dan constraint error driver menjadi domain error (`ErrNotFound`, `ErrConflict`) di repository.

<!-- checklist -->
- [ ] Semua query memakai varian `*Context`, menutup `rows.Close()`, memeriksa `rows.Err()`, dan memetakan `ErrNoRows` ke domain error
- [ ] Transaksi multi-query dibungkus lewat helper `RunInTx` dengan `defer Rollback` yang aman
