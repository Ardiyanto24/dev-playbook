---
id: database/timestamp/app-managed
domain: database
group: timestamp
title: Strategi updated_at Dikelola ORM / Aplikasi
description: Pembaruan kolom updated_at UTC secara eksplisit di lapisan ORM (@updatedAt) atau helper repository/clock aplikasi
order: 66
conflicts:
  - database/timestamp/db-trigger
---

## Pengelolaan `updated_at`: Dikelola ORM / Aplikasi

1. **Konsistensi Waktu UTC dari Aplikasi:**
   - Pada ekosistem ORM-driven (mis. Prisma `@updatedAt`) atau SQLite, kolom `updated_at` selalu diisi dari jam UTC terpusat aplikasi (`clock.Now().UTC()` di Go atau `@updatedAt` di Prisma).
   - Untuk query SQL manual / raw `UPDATE`, **wajib** menyertakan `updated_at = $now` secara eksplisit di setiap pernyataan `UPDATE` agar tidak ada kolom `updated_at` yang tertinggal basi.
   - Uji perubahan `updated_at` di integration test repository pada operasi pembaruan utama.

<!-- checklist -->
- [ ] Setiap operasi `UPDATE` (via ORM `@updatedAt` atau query repository manual) memperbarui `updated_at` dalam UTC secara konsisten
- [ ] Sumber waktu aplikasi selalu menggunakan UTC (`clock.Now().UTC()` / ISO-8601 `Z`)
