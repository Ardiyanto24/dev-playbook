---
id: database/access/go-ent
domain: database
group: access
title: Go Ent (Entity Framework)
description: Akses data codegen graph-based type-safe di Go memakai Ent dengan definisi skema eksplisit, eager loading terukur, dan transaksi tx
order: 34
requires:
  - lang:go
conflicts:
  - database/access/go-sqlc
  - database/access/go-raw
  - database/access/go-gorm
  - database/access/go-query-builder
  - database/access/node-prisma
  - database/access/node-drizzle
  - database/access/node-typeorm
  - database/access/node-kysely
---

<!-- target: database -->
## Lapisan Akses Data: Ent Schema & Migrasi Terkontrol

1. **Skema & Codegen Bersih:**
   - Definisikan entitas di `backend/ent/schema/*.go` lengkap dengan indeks eksplisit (`Indexes()`), constraint unik, tipe `uuid.UUID` untuk PK bisnis, serta field waktu UTC.
   - **Dilarang** mengedit manual file hasil `go generate ./ent`; commit kode generated dan verifikasi sinkronisasi di CI.
   - Untuk staging/produksi, gunakan migrasi SQL berversi (Atlas / versioned migration dari skema Ent) daripada menjalankan `client.Schema.Create(ctx)` otomatis saat startup server.

<!-- checklist -->
- [ ] Skema Ent mendefinisikan indeks/unique constraint eksplisit dan kode hasil `go generate ./ent` tidak pernah diedit manual
- [ ] Perubahan skema produksi diterapkan melalui migrasi berversi, bukan `Schema.Create` otomatis saat runtime startup

<!-- target: backend -->
## Integrasi Ent Client di Backend Go

1. **Repository Boundary, Eager Loading & Transaksi:**
   - Bungkus `*ent.Client` di lapisan `repository` dan petakan node `*ent.User` / `*ent.Order` ke struct domain (jangan mengekspos tipe `*ent.*` beserta edge internal langsung ke handler JSON).
   - Gunakan `.With<Edge>()` secara eksplisit untuk eager loading relasi yang dibutuhkan agar tidak memicu query N+1.
   - Gunakan helper transaksi `client.Tx(ctx)` dengan pola `defer tx.Rollback()` (abaikan `sql.ErrTxDone`) -> `tx.Commit()` dan petakan `ent.IsNotFound(err)` serta `ent.IsConstraintError(err)` menjadi domain error (`ErrNotFound`, `ErrConflict`).

<!-- checklist -->
- [ ] Tipe `*ent.*` terisolasi di lapisan repository dan tidak diserialisasi mentah ke respons HTTP
- [ ] Relasi dimuat lewat `.With<Edge>()` (anti N+1), transaksi memakai `client.Tx(ctx)` dengan `defer Rollback`, dan `ent.IsNotFound`/`IsConstraintError` dipetakan ke domain error
