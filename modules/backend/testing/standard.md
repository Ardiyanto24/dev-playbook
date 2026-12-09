---
id: backend/testing/standard
domain: backend
group: testing
title: Testing Backend Standar
description: Kombinasi unit test service dan integration test terhadap database sungguhan untuk keandalan harian
order: 71
conflicts:
  - backend/testing/light
  - backend/testing/strict
---

<!-- target: backend -->
## Strategi Pengujian Backend: Standar (Unit + Integration DB)

Setiap fitur backend wajib diverifikasi di dua lapisan agar logika bisnis maupun query SQL/ORM terbukti bekerja nyata:

1. **Unit Test (`service` & domain helpers):**
   - Uji seluruh cabang aturan bisnis, validasi input, pemeriksaan otorisasi kepemilikan, dan pemetaan error tanpa menyentuh jaringan.
   - Inject abstraksi waktu (`clock`) dan klien eksternal (payment/mail/storage) agar unit test berjalan di bawah beberapa milidetik dan 100% deterministik.
2. **Integration Test (Database Sungguhan + HTTP Handler):**
   - Jalankan test terhadap instance database nyata (PostgreSQL/SQLite uji dengan seluruh migrasi terpasang), bukan sekadar mock ORM.
   - Verifikasi constraint unik, foreign key, transaksi rollback saat gagal di tengah jalan, serta alur HTTP end-to-end (`httptest` di Go atau Supertest di NestJS) termasuk validasi status code dan payload `application/problem+json`.
   - Isolasi data tiap test case (rollback transaksi per tes atau truncate tabel terkendali) agar urutan eksekusi tes tidak saling memengaruhi.

<!-- checklist -->
- [ ] Seluruh aturan bisnis dan edge case di service memiliki unit test deterministik
- [ ] Query repository, transaksi, dan endpoint HTTP utama teruji oleh integration test terhadap database sungguhan
- [ ] Setiap test case terisolasi datanya dan lulus saat dijalankan paralel atau berulang

<!-- target: git -->
## Gerbang CI Backend (Level Standar)

Workflow `.github/workflows/backend.yml` (trigger `paths: ["backend/**", "db/**"]`) wajib menjalankan:
- Linter & security check dasar (`go vet`, `golangci-lint` atau ESLint + `tsc --noEmit`).
- Unit test dan integration test dengan database service container nyata di GitHub Actions.
- Pull Request tidak dapat di-merge sebelum seluruh unit + integration test hijau.

<!-- checklist -->
- [ ] CI backend menyalakan database uji nyata dan memblokir merge bila unit test atau integration test gagal
- [ ] Perubahan pada `db/**` turut memicu ulang integration test backend di CI
