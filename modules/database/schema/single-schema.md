---
id: database/schema/single-schema
domain: database
group: schema
title: Single Schema (public / default)
description: Seluruh tabel berada di satu skema default (public pada Postgres/Supabase atau default SQLite) dengan penamaan tabel yang bersih
order: 45
conflicts:
  - database/schema/multi-schema
---

## Struktur Skema: Single Schema (`public` / Default)

1. **Penamaan Tabel Terstruktur:**
   - Seluruh tabel berada dalam satu skema tunggal (`public` di PostgreSQL/Supabase atau skema default di SQLite).
   - Gunakan nama tabel jamak yang deskriptif dan tidak ambigu (mis. `users`, `sessions`, `orders`, `order_items`, `audit_logs`). Bila domain bertambah besar dan beberapa fitur punya entitas mirip, gunakan prefiks modul yang konsisten (mis. `billing_invoices`, `billing_payouts`).
2. **Kesederhanaan Migrasi & Foreign Key:**
   - Foreign key dan `JOIN` antar tabel dapat dirujuk langsung tanpa kualifikasi nama skema, namun tetap jaga batas tulis antar modul di lapisan aplikasi (service modul A tidak menulis langsung ke tabel milik modul B).

<!-- checklist -->
- [ ] Nama tabel konsisten jamak `snake_case`, bebas tabrakan nama, dan batas kepemilikan tulis antar modul tetap dijaga di kode aplikasi
