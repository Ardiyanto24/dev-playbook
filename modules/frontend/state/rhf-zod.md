---
id: frontend/state/rhf-zod
domain: frontend
group: state
title: React Hook Form + Zod
description: Pengelolaan form interaktif yang aksesibel dan type-safe memakai React Hook Form dengan skema validasi Zod
order: 47
requires:
  - fe:react
---

## Validasi & Pengelolaan Form: React Hook Form + Zod

1. **Skema Zod Sebagai Sumber Kebenaran Form:**
   - Setiap form non-trivial mendefinisikan skema Zod terpisah (`const schema = z.object(...)`), menurunkan tipe dengan `z.infer<typeof schema>`, dan menyambungkannya lewat `zodResolver(schema)` ke `useForm`.
   - Tulis pesan validasi yang spesifik, ringkas, dan ramah pengguna (bukan pesan default mentah Zod seperti `"Expected string, received undefined"`).
2. **Aksesibilitas, Proteksi Submit Ganda & Error Server:**
   - Setiap input wajib memiliki `<label htmlFor="...">` yang terlihat, `aria-invalid` saat error, dan pesan error terhubung via `aria-describedby`.
   - Nonaktifkan tombol submit dan tampilkan status loading selama `formState.isSubmitting` untuk mencegah pengiriman ganda.
   - Petakan array `errors: [{ field, message }]` dari respons `application/problem+json` (422) ke field terkait memakai `setError(field, { message })` serta tampilkan ringkasan error umum jika ada galat di tingkat form.

<!-- checklist -->
- [ ] Form memakai `useForm` + `zodResolver` dengan tipe diturunkan via `z.infer` dan pesan error ramah pengguna
- [ ] Setiap field memiliki `<label>` terlihat, `aria-invalid`, dan tombol submit dicegah dari double-submit saat `isSubmitting`
- [ ] Error validasi field dari server (`application/problem+json`) dipetakan kembali ke input terkait melalui `setError`
