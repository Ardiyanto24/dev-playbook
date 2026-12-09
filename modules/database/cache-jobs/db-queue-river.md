---
id: database/cache-jobs/db-queue-river
domain: database
group: cache-jobs
title: DB-Backed Queue (River di PostgreSQL)
description: Antrean pekerjaan latar belakang transaksional di atas PostgreSQL menggunakan River tanpa perlu Redis/broker terpisah
order: 71
requires:
  - db:postgres-like
  - lang:go
conflicts:
  - database/cache-jobs/none
  - database/cache-jobs/redis-valkey
---

<!-- target: database -->
## Background Jobs: River Queue di PostgreSQL

1. **Skema Terisolasi & Migrasi River:**
   - Jalankan migrasi bawaan River di skema khusus `river` (dimiliki oleh `db_owner`) agar tabel antrean tidak bercampur dengan tabel domain bisnis.
   - Jika memakai isolasi multi-role (`svc_*`), role API bisnis hanya diberi hak `INSERT` ke tabel antrean River (cukup untuk menjadwalkan job), sementara `svc_worker` diberi hak penuh atas skema `river`.

<!-- checklist -->
- [ ] Tabel River berada di skema `river` terpisah dan hak aksesnya dibatasi antara producer (`INSERT`) vs worker

<!-- target: backend -->
## Pola Transactional Enqueue & Worker River (Go)

1. **Enqueue Transaksional (`InsertTx`) Wajib:**
   - Setiap job yang dipicu perubahan state bisnis (mis. order dibayar -> kirim email/update statistik, upload selesai -> proses berkas) **wajib** dimasukkan menggunakan **`riverClient.InsertTx(ctx, tx, args, opts)`** dalam **transaksi database yang sama** agar tidak pernah ada job yatim saat transaksi rollback atau job hilang saat proses crash.
2. **Idempotensi, Retry & Worker Terpisah:**
   - Jalankan worker di binary terpisah (`cmd/worker/main.go`) agar beban pemrosesan latar belakang tidak mengganggu latensi server HTTP (`cmd/api`).
   - Setiap handler worker wajib **idempoten** (aman dieksekusi ulang karena mekanisme *at-least-once delivery*), memiliki timeout eksplisit, `MaxAttempts` terukur, dan `UniqueOpts` bila job sejenis tidak boleh menumpuk ganda.
   - Tangani sinyal `SIGTERM` dengan `riverClient.Stop(ctx)` agar job yang sedang berjalan diselesaikan rapi sebelum container berhenti.

<!-- checklist -->
- [ ] Seluruh job bisnis di-enqueue lewat `InsertTx` dalam transaksi DB yang sama dengan mutasi data
- [ ] Worker dijalankan di binary terpisah (`cmd/worker`), seluruh job idempoten dengan batas retry, dan shutdown memanggil `Stop(ctx)` dengan bersih

<!-- target: ops -->
## Operasional Container Worker River

- Definisikan layanan `worker` terpisah dari `api` di `ops/docker-compose.prod.yml` memakai tag image versi SemVer yang sama dan `stop_grace_period` memadai (mis. `30s`) untuk graceful shutdown job aktif.
- Pastikan migrasi DB + skema River selesai dijalankan sebelum `api` dan `worker` baru dimulai.

<!-- checklist -->
- [ ] Container `worker` terpisah dari `api` di `docker-compose.prod.yml` dengan `stop_grace_period` memadai untuk menyelesaikan job aktif
