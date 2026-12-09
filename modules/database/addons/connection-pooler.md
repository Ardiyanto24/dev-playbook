---
id: database/addons/connection-pooler
domain: database
group: addons
title: Connection Pooler (PgBouncer / Supavisor)
description: Pooling koneksi PostgreSQL di mode transaksi dengan pemisahan DIRECT_URL untuk migrasi dan penanganan batasan prepared statement/session state
order: 85
requires:
  - db:postgres-like
---

<!-- target: database -->
## Add-on Database: Connection Pooler (PgBouncer / Supavisor)

1. **Batasan Transaction Pooling Mode:**
   - Pada mode **transaction pooling**, koneksi fisik ke PostgreSQL dikembalikan ke pool setiap kali transaksi berakhir.
   - **Larangan fitur session-level:** jangan bergantung pada `SET` tingkat sesi (selalu gunakan **`SET LOCAL`** di dalam transaksi agar tidak bocor ke request lain), `LISTEN`/`NOTIFY`, advisory lock tingkat sesi (`pg_advisory_lock`; pakai `pg_advisory_xact_lock`), atau temporary table lintas transaksi.
   - Migrasi DDL (`goose`, `prisma migrate`, `dbmate`) **wajib** memakai koneksi langsung (`DIRECT_URL`, port `5432`) tanpa melewati transaction pooler.

<!-- checklist -->
- [ ] Semua setting konteks transaksi (mis. `app.tenant_id`/`app.user_id`) menggunakan `SET LOCAL` di dalam transaksi, bukan `SET` session-level
- [ ] Migrasi DDL menggunakan `DIRECT_URL` langsung ke PostgreSQL (bukan lewat transaction pooler)

<!-- target: backend -->
## Konfigurasi Driver Backend untuk Connection Pooler

- Pada `pgx/v5` (Go), atur `DefaultQueryExecMode: pgx.QueryExecModeSimpleProtocol` (atau mode cache statement yang kompatibel dengan PgBouncer >= 1.21) agar tidak muncul error `prepared statement already exists`.
- Pada Prisma (Node), tambahkan parameter `?pgbouncer=true` pada `DATABASE_URL` runtime sambil mendefinisikan `directUrl = env("DIRECT_URL")` untuk migrasi.
- Setel ukuran pool lokal per instance backend agar total koneksi dari seluruh replika tetap di bawah kapasitas `max_client_conn` pooler.

<!-- checklist -->
- [ ] Driver backend dikonfigurasi kompatibel dengan transaction pooling (`QueryExecModeSimpleProtocol` / `?pgbouncer=true`) dan ukuran pool lokal terukur

<!-- target: ops -->
## Operasional Connection Pooler di Produksi

- Jalankan PgBouncer di jaringan internal Docker/VPC tanpa port publik, gunakan `auth_type = scram-sha-256`, serta pantau metrik `cl_waiting` dan `sv_active` (antrean menunggu koneksi menandakan `default_pool_size` atau query lambat perlu ditangani).
- Pastikan `DATABASE_URL` (via pooler) dan `DIRECT_URL` (langsung, hanya untuk job migrasi) terdokumentasi jelas di `ops/.env.example`.

<!-- checklist -->
- [ ] Pooler berjalan di jaringan privat dengan `scram-sha-256` serta pemisahan `DATABASE_URL` dan `DIRECT_URL` di `.env.example`
