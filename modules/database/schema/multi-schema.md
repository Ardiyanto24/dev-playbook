---
id: database/schema/multi-schema
domain: database
group: schema
title: Multi-Schema Modular (Per Domain)
description: Pemisahan tabel PostgreSQL ke dalam skema khusus per modul domain untuk menegakkan data boundary dan hak akses ketat
order: 46
requires:
  - db:postgres-like
conflicts:
  - database/schema/single-schema
---

## Struktur Skema: Multi-Schema per Modul Domain

Alih-alih mencampur puluhan tabel ke skema `public`, pecah tabel ke dalam skema PostgreSQL yang sejajar 1-ke-1 dengan modul domain backend (contoh: `auth`, `catalog`, `billing`, `analytics`, `ops`):

1. **Aturan Penempatan & Kualifikasi Eksplisit:**
   - Setiap modul domain hanya memiliki dan menulis ke skemanya sendiri (`auth.users`, `billing.orders`, `ops.audit_logs`). Dilarang menaruh tabel bisnis baru ke skema `public`.
   - Selalu tulis nama skema secara eksplisit pada seluruh file migrasi DDL dan query SQL (`SELECT ... FROM billing.orders`), jangan bergantung pada `search_path` implisit yang rawan salah target.
2. **Boundary Lintas Skema:**
   - Tulis (`INSERT`/`UPDATE`/`DELETE`) lintas skema dari modul lain **dilarang**; komunikasi tulis dilakukan lewat interface modul di backend atau job antrean.
   - `JOIN` lintas skema hanya diperbolehkan untuk operasi baca/agregasi atau melalui `VIEW` resmi yang telah disepakati batas hak aksesnya.

<!-- checklist -->
- [ ] Tabel baru ditempatkan pada skema modul domain yang tepat (tidak dicampur ke `public`)
- [ ] Semua migrasi dan query SQL menyebut nama skema secara eksplisit (`schema.table`) tanpa mengandalkan `search_path` implisit
- [ ] Tidak ada modul aplikasi yang menulis langsung ke skema milik modul lain
