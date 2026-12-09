---
id: database/isolation/multi-role
domain: database
group: isolation
title: Multi-Role Isolation (db_owner + svc_*)
description: Pemisahan ketat role database per audiens/layanan (db_owner khusus migrasi, svc_* runtime dengan prinsip least privilege dan uji negatif)
order: 41
requires:
  - db:postgres-like
conflicts:
  - database/isolation/single-role
  - database/isolation/rls
---

<!-- target: database -->
## Isolasi Akses Database: Multi-Role (`db_owner` + `svc_*`)

Aplikasi **tidak pernah** menggunakan superuser, `db_owner`, atau satu role tunggal untuk semua audiens:

1. **Pemisahan Role & Prinsip Least Privilege:**
   - **`db_owner`:** pemilik seluruh objek database dan satu-satunya role yang menjalankan migrasi DDL. **Dilarang keras** dipakai oleh proses aplikasi runtime (`api`/`worker`).
   - **Role runtime per audiens (`svc_*`):** buat role terpisah sesuai batas kepercayaan (contoh: `svc_public`, `svc_user`, `svc_admin`, `svc_billing`, `svc_worker`). Setiap role hanya menerima `GRANT` minimal atas skema, tabel, dan bahkan kolom tertentu (`GRANT UPDATE (col1, col2) ON ...`) yang memang menjadi tanggung jawabnya.
   - Cabut (`REVOKE`) hak `PUBLIC` default pada skema agar role baru tidak mewarisi izin yang tidak disengaja.
   - Tetapkan batas koneksi, `statement_timeout`, dan `idle_in_transaction_session_timeout` per role.
2. **Sinkronisasi Migrasi & Uji Negatif Hak Akses:**
   - Setiap migrasi yang menambah/mengubah tabel **wajib** memperbarui pernyataan `GRANT`/`REVOKE` pada file migrasi yang sama.
   - Tulis **uji negatif hak akses** di test suite / CI yang terhubung memakai kredensial `svc_*` sungguhan untuk membuktikan bahwa role X **ditolak (`permission denied`)** saat mencoba membaca/mengubah tabel atau kolom di luar wewenangnya.

<!-- checklist -->
- [ ] `db_owner` hanya dipakai saat migrasi dan dilarang digunakan pada runtime `api`/`worker`
- [ ] Setiap migrasi tabel baru memperbarui `GRANT`/`REVOKE` role `svc_*` pada migrasi yang sama
- [ ] Tersedia uji negatif hak akses yang membuktikan role `svc_*` ditolak mengakses tabel/kolom terlarang

<!-- target: backend -->
## Registry Connection Pool Multi-Role di Backend

1. **Pool Terpisah per Role (`svc_*`):**
   - Backend membuka registry `pgxpool` terpisah untuk setiap role `svc_*` di `internal/platform/db/` dan menyuntikkan **hanya pool yang tepat** ke masing-masing modul/handler (contoh: handler publik hanya menerima pool `svc_public`, worker hanya menerima `svc_worker`).
   - Dilarang menyediakan helper global yang mengizinkan sembarang handler memilih pool admin/owner secara bebas.

<!-- checklist -->
- [ ] Backend menyuntikkan connection pool `svc_*` sesuai audiens handler/worker dan tidak pernah memakai pool `db_owner` saat runtime
