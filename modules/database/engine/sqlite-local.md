---
id: database/engine/sqlite-local
domain: database
group: engine
title: SQLite Lokal (WAL Mode)
description: Database SQLite berbasis file lokal dengan WAL mode, single-writer discipline, dan backup snapshot/Litestream
order: 21
provides:
  - db:sqlite
conflicts:
  - database/engine/postgres-vps
  - database/engine/supabase
---

<!-- target: database -->
## Engine Database: SQLite Lokal (WAL Mode)

SQLite sangat cepat dan sederhana untuk aplikasi single-node, dengan syarat disiplin pragma dan batas konkurensi diterapkan ketat:

1. **Pragma Wajib Saat Startup Koneksi:**
   - `PRAGMA journal_mode = WAL;` (mengizinkan baca paralel saat satu writer aktif).
   - `PRAGMA foreign_keys = ON;` (wajib dipasang per koneksi karena SQLite menonaktifkannya secara default).
   - `PRAGMA busy_timeout = 5000;` (mencegah error `SQLITE_BUSY` sesaat pada contention ringan).
   - `PRAGMA synchronous = NORMAL;` (seimbang antara durabilitas WAL dan performa tulis).
2. **Disiplin Single-Writer & Tipe Data:**
   - Hindari transaksi tulis berdurasi panjang (jangan pernah melakukan panggilan HTTP eksternal di dalam transaksi SQLite).
   - Simpan UUID sebagai `TEXT`, waktu UTC sebagai `TEXT` (RFC 3339 `2026-01-01T00:00:00Z`) atau `INTEGER` Unix epoch secara konsisten di seluruh tabel, nilai uang sebagai `INTEGER`, dan boolean sebagai `INTEGER` (`0`/`1`) dengan `CHECK (col IN (0, 1))`.
   - Pisahkan pool baca vs tulis (`MaxOpenConns(1)` untuk writer bila memakai driver Go) agar tidak terjadi lock contention.

<!-- checklist -->
- [ ] Pragma `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000`, dan `synchronous=NORMAL` aktif saat inisialisasi koneksi
- [ ] Tidak ada panggilan jaringan eksternal di dalam transaksi tulis dan format waktu/UUID/uang konsisten di seluruh tabel

<!-- target: ops -->
## Operasional & Backup SQLite di VPS

1. **Persistent Volume & Single Writer:**
   - Simpan file `.db`, `-wal`, dan `-shm` pada **persistent Docker volume lokal** (bukan NFS/network mount yang rawan korup) dan jalankan **tepat 1 instance writer** per database.
2. **Backup Aman (Dilarang `cp` Mentah Saat Aktif):**
   - Jangan menyalin file `.db` mentah saat server sedang menulis karena berisiko korup.
   - Gunakan `sqlite3 <db> ".backup '<target>'"` terjadwal harian ke object storage eksternal, atau pasang **Litestream** untuk replikasi WAL kontinu ke S3/R2 agar RPO mendekati detik.

<!-- checklist -->
- [ ] File SQLite disimpan pada persistent volume lokal dengan tepat 1 container writer (tanpa replikasi multi-replica horizontal)
- [ ] Backup memakai perintah `.backup` online atau Litestream ke storage eksternal, bukan `cp` mentah saat proses berjalan
