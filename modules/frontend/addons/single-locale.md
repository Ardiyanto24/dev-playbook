---
id: frontend/addons/single-locale
domain: frontend
group: addons
title: Single Locale (1 Bahasa Tanpa Framework i18n)
description: Sentralisasi teks UI dan format lokal dalam satu bahasa secara rapi tanpa overhead library i18n penuh
order: 85
conflicts:
  - frontend/addons/i18n
---

## Lokalisasi Frontend: Satu Bahasa (Single Locale)

Proyek ini menggunakan **satu bahasa antarmuka** tanpa memasang framework i18n penuh (`next-intl`/`i18next`), namun tetap menjaga teks dan pemformatan terpusat:

1. **Sentralisasi Copy & Pemetaan Error:**
   - Kumpulkan teks UI berulang (label status, tombol standar, pesan validasi, dan pemetaan kode error `application/problem+json`) di `src/lib/copy/` atau `src/constants/messages.ts` agar perubahan istilah produk cukup dilakukan di satu tempat.
   - Jangan menyebar string kode error mentah atau pesan tidak konsisten di puluhan komponen.
2. **Pemformatan Tanggal, Angka & Mata Uang:**
   - Gunakan helper terpusat berbasis `Intl.NumberFormat` dan `Intl.DateTimeFormat` dengan locale serta timezone eksplisit (`id-ID` / `Asia/Jakarta` atau sesuai target proyek) agar hasil render SSR dan klien identik (mencegah React hydration mismatch).

<!-- checklist -->
- [ ] Pesan error API, label status, dan copy UI berulang terpusat tanpa duplikasi string tersebar dan tanpa boilerplate i18n berlebih
- [ ] Pemformatan angka, mata uang, dan tanggal memakai helper `Intl.*` terpusat dengan locale & timezone eksplisit (bebas hydration mismatch)
