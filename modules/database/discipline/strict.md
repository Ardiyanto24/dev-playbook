---
id: database/discipline/strict
domain: database
group: discipline
title: Disiplin Performa & Uji DB Ketat
description: Seed idempoten, generator seed-load realistis, wajib EXPLAIN (ANALYZE, BUFFERS) jalur panas, dan uji negatif hak akses di CI
order: 81
conflicts:
  - database/discipline/light
---

<!-- target: database -->
## Disiplin Performa & Uji Database: Ketat (Production Scale)

1. **Seed Idempoten & Generator Beban (`seed-load`):**
   - Sediakan `seed` idempoten untuk pengembangan harian dan **`seed-load`** yang membangkitkan volume data realistis (ribuan hingga puluhan ribu baris) untuk pengujian performa nyata.
2. **Wajib `EXPLAIN (ANALYZE, BUFFERS)` pada Jalur Panas:**
   - Setiap PR yang menambah atau mengubah query/tabel pada jalur panas (pencarian katalog, dashboard utama, autosave, checkout/webhook, agregasi laporan) **wajib** melampirkan output `EXPLAIN (ANALYZE, BUFFERS)` terhadap data **`seed-load`**, bukan pada tabel kosong.
   - Pastikan query jalur panas menggunakan Index Scan / Index Only Scan yang efisien tanpa sequential scan berulang pada tabel besar dan tanpa *table bloat* (pertimbangkan `fillfactor` dan autovacuum pada tabel dengan frekuensi `UPDATE` tinggi).
3. **Verifikasi Migrasi & Hak Akses:**
   - Uji migrasi dari (a) database kosong **dan** (b) snapshot rilis sebelumnya agar kompatibilitas mundur dan data eksisting terjamin.
   - Jalankan harness uji negatif hak akses role/policy setiap kali migrasi berubah.

<!-- checklist -->
- [ ] Tersedia skrip `seed` idempoten dan generator volume `seed-load` tanpa data produksi mentah
- [ ] Perubahan query/tabel jalur panas melampirkan hasil `EXPLAIN (ANALYZE, BUFFERS)` di atas data `seed-load`
- [ ] Migrasi terverifikasi sukses dari database kosong maupun di atas snapshot rilis sebelumnya

<!-- target: git -->
## Gerbang CI Database (Level Ketat)

Workflow `.github/workflows/db.yml` (trigger `paths: ["db/**"]`) wajib menjalankan:
- Eksekusi seluruh migrasi dari DB kosong **dan** upgrade di atas baseline/snapshot rilis sebelumnya.
- Harness uji negatif hak akses database (memastikan role runtime/RLS menolak operasi di luar izin).
- Verifikasi sinkronisasi codegen (`sqlc generate` / `prisma generate`) bebas diff yang belum di-commit.

<!-- checklist -->
- [ ] CI database menjalankan uji migrasi penuh (kosong + upgrade), harness uji negatif hak akses, dan cek drift codegen
