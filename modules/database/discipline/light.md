---
id: database/discipline/light
domain: database
group: discipline
title: Disiplin Performa & Uji DB Ringan
description: Seed dasar idempoten, indeks FK/query utama, dan verifikasi migrasi bersih dari database kosong untuk MVP
order: 80
conflicts:
  - database/discipline/strict
---

<!-- target: database -->
## Disiplin Performa & Seed Database: Ringan (MVP)

1. **Seed Lokal Idempoten:**
   - Sediakan skrip seed (`db/seed/`) yang **idempoten** (`ON CONFLICT DO NOTHING` / upsert) sehingga aman dijalankan berulang di lokal dan CI untuk menyiapkan data referensi dasar serta akun uji lokal.
2. **Indeks Dasar Wajib:**
   - Pasang indeks pada seluruh foreign key yang dipakai pada `JOIN`/filter serta pada kolom pencarian/sortir utama (`(user_id, created_at DESC)`).
   - Hindari query `N+1` dan hindari `SELECT *` pada endpoint berulang.

<!-- checklist -->
- [ ] Skrip seed lokal bersifat idempoten dan tidak mengandung data produksi mentah
- [ ] Seluruh FK yang difilter dan pola query utama memiliki indeks yang sesuai

<!-- target: git -->
## Gerbang CI Database (Level Ringan)

Workflow `.github/workflows/db.yml` (trigger `paths: ["db/**"]`) wajib memverifikasi bahwa seluruh file migrasi berjalan sukses dari database kosong hingga versi terbaru.

<!-- checklist -->
- [ ] CI menjalankan seluruh migrasi database dari kondisi kosong pada setiap PR yang mengubah `db/**`
