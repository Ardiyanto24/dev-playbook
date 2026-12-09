---
id: backend/pattern/three-layer
domain: backend
group: pattern
title: Controller/Handler - Service - Repository (3-Layer)
description: Pola kode internal 3 lapis dengan pemisahan tegas transport HTTP, aturan bisnis/transaksi, dan akses data
order: 40
conflicts:
  - backend/pattern/clean-architecture
---

## Pola Kode Internal: 3-Layer (Handler/Controller -> Service -> Repository)

Setiap fitur backend dibagi menjadi 3 lapisan berurutan dengan tanggung jawab yang tidak boleh bercampur:

```text
Handler / Controller (HTTP boundary)
        │  DTO tervalidasi + context + identitas aktor
        ▼
Service (aturan bisnis, otorisasi kepemilikan, transaksi DB, enqueue job)
        │  parameter query terstruktur + tx/context
        ▼
Repository (akses data / pembungkus sqlc atau ORM)
```

1. **Lapisan Handler / Controller:**
   - Tugas: bind input HTTP, jalankan validasi skema, ekstrak identitas pengguna/peran dari context, panggil satu metode service, dan bentuk respons HTTP / `application/problem+json`.
   - **Dilarang:** menjalankan query database, mengelola transaksi DB, atau menanam aturan bisnis (kalkulasi harga, pemeriksaan status transisi, dsb.).
2. **Lapisan Service:**
   - Tugas: seluruh aturan bisnis, validasi kepemilikan resource (`resource.owner_id === actor.id`), orkestrasi transaksi lintas repository, pencatatan audit log, dan penjadwalan background job.
   - **Dilarang:** bergantung pada objek transport HTTP (`echo.Context`, `http.ResponseWriter`, Express `Response`) sehingga service dapat diuji lewat unit test langsung.
   - Mengembalikan typed/sentinel domain error (contoh: `ErrNotFound`, `ErrForbidden`, `ErrConflict`, `ErrValidation`) yang kemudian dipetakan handler ke HTTP status yang tepat.
3. **Lapisan Repository:**
   - Tugas: eksekusi query SQL atau operasi ORM di atas koneksi/transaksi yang diberikan, pemetaan baris DB ke struct/entitas domain, dan menerjemahkan error unik/not-found DB ke error domain bersih.
   - **Dilarang:** membuat keputusan bisnis, memeriksa peran pengguna, atau memanggil layanan eksternal (email/payment gateway).

<!-- checklist -->
- [ ] Handler/Controller tidak mengandung query SQL/ORM maupun aturan bisnis
- [ ] Service menangani seluruh aturan bisnis, pemeriksaan kepemilikan resource, dan batas transaksi tanpa bergantung ke framework HTTP
- [ ] Repository hanya mengeksekusi operasi data dan memetakan error DB (not found / unique violation) ke error domain terstruktur
