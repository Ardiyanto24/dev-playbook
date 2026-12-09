---
id: database/engine/postgres-vps
domain: database
group: engine
title: PostgreSQL Self-Hosted (VPS)
description: PostgreSQL yang di-host mandiri di VPS dengan isolasi jaringan privat, ekstensi dasar, dan backup pg_dump/PITR
order: 20
provides:
  - db:postgres-like
conflicts:
  - database/engine/sqlite-local
  - database/engine/supabase
---

<!-- target: database -->
## Engine Database: PostgreSQL Self-Hosted (VPS)

1. **Tipe & Ekstensi Standar:**
   - Gunakan `timestamptz` untuk seluruh waktu UTC, `uuid` untuk primary key bisnis (UUID v7 dari aplikasi), `numeric(p,s)` atau `bigint` untuk nilai uang/persentase, serta `text` + `CHECK (...)` untuk kolom status.
   - Ekstensi yang umum diaktifkan melalui migrasi awal: `citext` (email/username case-insensitive), `pg_trgm` (pencarian teks), dan `pg_stat_statements` (audit query lambat).
2. **Koneksi & Ketahanan:**
   - Backend terhubung melalui **nama host** (bukan alamat IP statis) dengan TLS diaktifkan di produksi agar migrasi ke replika/VPS baru tidak memerlukan perubahan kode.
   - Konfigurasikan `statement_timeout`, `idle_in_transaction_session_timeout`, serta ukuran connection pool secara eksplisit di aplikasi/role DB.

<!-- checklist -->
- [ ] Seluruh waktu menggunakan `timestamptz` UTC, status memakai `text` + `CHECK`, dan ekstensi dipasang lewat file migrasi
- [ ] Koneksi runtime memakai nama host dengan timeout query dan batas pool terkonfigurasi eksplisit

<!-- target: ops -->
## Operasional & Backup PostgreSQL VPS

1. **Isolasi Jaringan:**
   - Port `5432` PostgreSQL **dilarang keras** terbuka ke internet publik (`0.0.0.0:5432`). Akses hanya melalui jaringan privat Docker, private VPC/VLAN, atau tunnel VPN/SSH.
2. **Strategi Backup & Uji Restore:**
   - Skala kecil-menengah: jalankan `pg_dump --format=custom` terenkripsi terjadwal harian ke **object storage di penyedia berbeda** dari VPS database, dengan retensi minimal 7–30 hari.
   - Skala kritis/transaksi finansial: aktifkan Point-in-Time Recovery (PITR) memakai arsip WAL kontinu (`pgBackRest` atau `WAL-G`) ke object storage terenkripsi terpisah.
   - Jalankan **latihan restore terjadwal** ke instance uji untuk memastikan arsip backup benar-benar dapat dipulihkan; backup yang tidak pernah diuji restore dianggap tidak ada.

<!-- checklist -->
- [ ] Port `5432` PostgreSQL tidak diekspos ke publik dan hanya dapat diakses oleh layanan internal
- [ ] Skrip backup terenkripsi (`pg_dump` atau `pgBackRest`/`WAL-G` PITR) mengirim arsip ke lokasi di luar VPS database
- [ ] Prosedur restore ke lingkungan uji terdokumentasi di `ops/scripts/` dan diverifikasi secara berkala
