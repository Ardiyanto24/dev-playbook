---
id: database/timestamp/db-trigger
domain: database
group: timestamp
title: Strategi updated_at via Trigger Database
description: Pembaruan kolom updated_at otomatis di level PostgreSQL memakai fungsi trigger bersama set_updated_at()
order: 65
requires:
  - db:postgres-like
conflicts:
  - database/timestamp/app-managed
---

## Pengelolaan `updated_at`: Trigger Database (PostgreSQL)

1. **Fungsi Trigger Bersama:**
   - Definisikan satu fungsi trigger bersama pada migrasi awal:
     ```sql
     CREATE OR REPLACE FUNCTION set_updated_at()
     RETURNS TRIGGER AS $$
     BEGIN
       NEW.updated_at = now();
       RETURN NEW;
     END;
     $$ LANGUAGE plpgsql;
     ```
   - Pasang trigger `BEFORE UPDATE ON <tabel> FOR EACH ROW EXECUTE FUNCTION set_updated_at();` pada **setiap tabel** yang memiliki kolom `updated_at timestamptz NOT NULL DEFAULT now()`.
   - Dengan trigger di level DB, setiap `UPDATE` (baik dari aplikasi, job worker, maupun migrasi backfill) dijamin selalu memperbarui `updated_at` secara konsisten tanpa risiko lupa menyetelnya di query SQL.

<!-- checklist -->
- [ ] Fungsi trigger `set_updated_at()` terpasang pada setiap tabel yang memiliki kolom `updated_at`
- [ ] Kolom `created_at` dan `updated_at` bertipe `timestamptz NOT NULL DEFAULT now()`
