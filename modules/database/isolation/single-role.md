---
id: database/isolation/single-role
domain: database
group: isolation
title: Single Role (1 Connection Pool)
description: Isolasi akses sederhana memakai 1 role aplikasi runtime terpisah dari role migrasi/admin dengan otorisasi penuh di service layer
order: 40
conflicts:
  - database/isolation/multi-role
  - database/isolation/rls
---

## Isolasi Akses Database: Single Role (1 Pool)

1. **Pemisahan Minimal Runtime vs Migrasi:**
   - Aplikasi runtime memakai **satu connection pool** dengan role non-superuser (`app_runtime`) yang hanya memiliki hak DML (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) dan **tidak memiliki izin DDL** (`CREATE`/`ALTER`/`DROP`) pada produksi (bila memakai PostgreSQL).
   - Migrasi dijalankan dengan kredensial terpisah (`db_owner`) pada langkah deploy terpisah.
2. **Otorisasi di Lapisan Service:**
   - Karena seluruh request berbagi 1 role DB, **setiap** query baca/tulis pada resource milik pengguna wajib menyertakan filter kepemilikan (`WHERE id = $1 AND user_id = $2`) dan pemeriksaan peran eksplisit di lapisan service.
   - Jangan pernah bergantung hanya pada parameter ID dari klien tanpa memeriksa pemilik resource.

<!-- checklist -->
- [ ] Koneksi runtime aplikasi tidak memakai superuser dan dipisahkan dari kredensial migrasi DDL (di PostgreSQL)
- [ ] Setiap query data sensitif/privat menyertakan filter kepemilikan eksplisit (`user_id`/`owner_id`) di service/repository
