---
id: database/access/go-sqlc
domain: database
group: access
title: Go sqlc + pgx
description: Lapisan akses data SQL-first bertipe statis di Go memakai sqlc dan driver pgx/v5 tanpa ORM
order: 30
requires:
  - lang:go
conflicts:
  - database/access/go-raw
  - database/access/go-gorm
  - database/access/go-ent
  - database/access/go-query-builder
  - database/access/node-prisma
  - database/access/node-drizzle
  - database/access/node-typeorm
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: `sqlc` (SQL-First)

1. **Lokasi & Konvensi Query SQL:**
   - Simpan seluruh file query di `db/queries/{module}/*.sql` dengan anotasi `sqlc` jelas (`-- name: GetOrderByID :one`, `:many`, `:exec`, `:execrows`).
   - Dilarang menulis `SELECT *` pada query produksi; sebutkan nama kolom secara eksplisit agar perubahan kolom tidak mematahkan mapping diam-diam atau membocorkan kolom sensitif (seperti `password_hash` atau `secret_enc`).
   - Konfigurasikan `sqlc.yaml` dengan pemetaan tipe eksplisit ke `uuid.UUID` dan `time.Time` (UTC) serta `emit_pointers_for_null_types: true` (atau tipe nullable eksplisit konsisten).
2. **Artefak Tergenerate:**
   - Kode hasil `sqlc generate` di `backend/internal/{module}/internal/store/` **wajib di-commit** ke Git dan **dilarang diedit manual**. CI wajib memeriksa `sqlc generate && git diff --exit-code`.

<!-- checklist -->
- [ ] Semua query `sqlc` berada di `db/queries/{module}/` dengan daftar kolom eksplisit (tanpa `SELECT *`)
- [ ] Hasil `sqlc generate` ter-commit bersih tanpa edit manual dan diverifikasi bebas diff di CI

<!-- target: backend -->
## Integrasi `sqlc` + `pgx/v5` di Backend Go

1. **Pembungkus Repository & Transaksi (`WithTx`):**
   - Setiap modul membungkus `store.Queries` di dalam `repository.go`.
   - Jalankan operasi multi-query dalam satu transaksi menggunakan `pool.BeginTx(ctx, pgx.TxOptions{})`, buat instance `q.WithTx(tx)`, `defer tx.Rollback(ctx)`, lalu `tx.Commit(ctx)` di akhir.
   - Terjemahkan `pgx.ErrNoRows` menjadi `ErrNotFound` dan `pgconn.PgError` (`23505` unique violation, `23503` foreign key violation) menjadi error domain terstruktur di lapisan repository.
2. **Parameterisasi & Keamanan:**
   - Gunakan parameter `$1, $2` bawaan `sqlc`; dilarang menyusun query SQL lewat konkatenasi string `fmt.Sprintf`.

<!-- checklist -->
- [ ] Repository membungkus `sqlc` dengan `WithTx` untuk transaksi dan memetakan `pgx.ErrNoRows` serta `PgError` ke error domain
- [ ] Tidak ada SQL dinamis hasil konkatenasi string mentah di backend Go
