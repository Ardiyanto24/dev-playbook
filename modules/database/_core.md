---
id: database/_core
domain: database
group: _core
title: Database Core
description: Standar inti database (UUID v7, konvensi snake_case, anti-float uang, text+CHECK, disiplin migrasi dan data)
order: 10
---

## Prinsip Inti Skema & Disiplin Database

Aturan dasar berikut berlaku lintas engine database untuk menjaga konsistensi, portabilitas, dan integritas data jangka panjang:

1. **Primary Key:**
   - Entitas bisnis utama menggunakan **UUID v7** (terurut waktu agar indeks B-tree tidak terfragmentasi) yang dihasilkan di lapisan aplikasi atau helper terstandar.
   - Tabel log/event/ledger berurutan (mis. `audit_logs`, `payment_events`, `ledger_entries`) boleh memakai **`bigint` auto-increment / `GENERATED ALWAYS AS IDENTITY`** untuk efisiensi ruang dan urutan sekuensial.
2. **Konvensi Penamaan & Tipe Data:**
   - Gunakan Bahasa Inggris **`snake_case`** di seluruh tabel, kolom, indeks, dan constraint.
   - Nama tabel berbentuk **jamak** (mis. `users`, `orders`, `order_items`, `audit_logs`).
   - Foreign key berakhiran **`_id`** (mis. `user_id`, `organization_id`) dan selalu memiliki indeks jika sering dipakai pada `JOIN` atau filter `WHERE`.
   - Kolom waktu disimpan dalam **UTC** dengan sufiks **`_at`** (`created_at`, `updated_at`, `paid_at`, `expires_at`), bertipe `timestamptz` di PostgreSQL atau ISO-8601 UTC / integer epoch konsisten di SQLite.
   - Kolom nilai uang dilarang memakai tipe floating-point (`real`, `float`, `double`). Gunakan integer satuan terkecil (`bigint`, mis. `amount_cents` atau `price_idr`) atau `numeric(p,s)` eksak.
   - Kolom status dan kategori terbatas menggunakan **`text` + `CHECK (...)` constraint** (bukan native database `ENUM`) agar mudah berevolusi via migrasi dan portabel lintas PostgreSQL maupun SQLite.
3. **Disiplin Migrasi & Lingkungan:**
   - Semua perubahan struktur tabel, indeks, constraint, trigger, atau view wajib masuk melalui file migrasi berversi di repositori (`db/migrations/` atau folder migrasi resmi proyek).
   - Skema staging dan produksi **dilarang** diubah secara manual lewat konsol SQL.
   - Data produksi mentah **dilarang keras** disalin langsung ke lingkungan lokal atau staging tanpa proses anonimisasi PII penuh.
   - Semua operasi mutasi lintas tabel yang harus konsisten (mis. pencatatan transaksi + mutasi saldo) wajib dibungkus dalam **satu transaksi database** dengan kunci baris (`SELECT ... FOR UPDATE`) atau unique constraint idempoten bila rawan race condition.

<!-- checklist -->
- [ ] Entitas bisnis memakai UUID v7 sebagai primary key (tabel log berurutan boleh memakai bigint identity)
- [ ] Penamaan tabel jamak snake_case, FK berakhiran `_id`, waktu UTC berakhiran `_at`, nilai uang bebas float, dan status memakai `text` + `CHECK`
- [ ] Semua perubahan skema tercatat dalam file migrasi berversi tanpa modifikasi manual di staging/produksi
- [ ] Data produksi mentah tidak pernah disalin ke lingkungan lokal atau staging tanpa anonimisasi penuh
