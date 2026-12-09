---
id: bridges/conventions/_core
domain: bridge
group: _core
title: Bridge Conventions Core
description: Konvensi lintas-domain BE dan FE (Presigned URL upload, pagination Cursor/Offset, format error application/problem+json RFC 9457)
order: 15
---

<!-- target: frontend -->
## Konvensi Komunikasi Bersama BE-FE (Frontend)

1. **Unggah Berkas via Presigned URL:**
   - Browser **dilarang** mengunggah file besar (gambar resolusi tinggi, dokumen, arsip) melewati server backend/BFF sebagai proxy biner permanen.
   - Alur wajib: (a) frontend meminta slot upload + presigned URL berumur pendek ke backend, (b) frontend mengunggah langsung berkas ke object storage memakai URL tersebut, (c) frontend memanggil endpoint konfirmasi agar backend memverifikasi ukuran/checksum dan memproses berkas.
2. **Pagination (Cursor & Offset):**
   - Daftar berkinerja tinggi / feed / riwayat panjang memakai **Cursor Pagination** (`?limit=&cursor=` dengan respons `{ items, next_cursor }`).
   - Tabel admin dengan lompat halaman dan total baris memakai **Offset Pagination** (`?page=&limit=` dengan respons `{ items, page, limit, total }`).
   - Seluruh state filter, sort, dan halaman disinkronkan bersih melalui parameter URL atau state query agar tautan dapat dibagikan dan tombol back browser berfungsi normal.
3. **Penanganan Format Error `application/problem+json` (RFC 9457):**
   - Klien API pusat wajib mem-parsing respons error dengan header `Content-Type: application/problem+json` (`type`, `title`, `status`, `code`, `request_id`, dan `errors` untuk validasi field).
   - Petakan `code` stabil (contoh: `auth.invalid_credentials`, `validation.failed`) ke pesan pengguna yang jelas; jangan pernah menampilkan `detail` teknis mentah ke layar, dan sertakan `request_id` hanya bila perlu untuk dukungan pelaporan bug.

<!-- checklist -->
- [ ] Unggah berkas memakai alur Presigned URL langsung ke object storage diikuti konfirmasi ke backend
- [ ] Komponen daftar/tabel menangani pagination Cursor atau Offset sesuai kontrak endpoint
- [ ] Lapisan klien API mem-parsing `application/problem+json` dan memetakan `code` error ke pesan ramah tanpa menampilkan detail teknis mentah

<!-- target: backend -->
## Konvensi Komunikasi Bersama BE-FE (Backend)

1. **Unggah Berkas via Presigned URL:**
   - Backend menyediakan endpoint penerbitan Presigned URL berumur pendek dengan validasi batas ukuran berkas, tipe MIME yang diizinkan, serta penamaan object key unik yang tidak berasal dari nama file mentah pengguna.
   - Setelah unggah selesai, endpoint konfirmasi memverifikasi keberadaan, ukuran, dan *magic bytes* berkas di storage sebelum mencatatnya sebagai aset aktif.
2. **Pagination (Cursor & Offset):**
   - Semua endpoint koleksi **wajib** memiliki batas `limit` default dan maksimum (`max_limit`, mis. 100); dilarang mengembalikan seluruh isi tabel tanpa paginasi.
   - Gunakan **Cursor Pagination** (`next_cursor` opaque base64url) untuk jalur panas/dataset besar agar terhindar dari degradasi `OFFSET` besar; gunakan **Offset Pagination** (`page`, `limit`, `total`) hanya untuk tabel operasional berukuran terkendali yang membutuhkan nomor halaman.
   - Urutan (`ORDER BY`) wajib deterministik dengan tie-breaker unik (mis. `created_at DESC, id DESC`).
3. **Format Error Standar `application/problem+json` (RFC 9457):**
   - Seluruh error HTTP 4xx/5xx dari API wajib mengembalikan `Content-Type: application/problem+json`:
     ```json
     {
       "type": "https://api.domain.com/problems/validation-failed",
       "title": "Validasi input gagal",
       "status": 422,
       "code": "validation.failed",
       "request_id": "req_019...",
       "errors": [
         { "field": "email", "message": "format email tidak valid" }
       ]
     }
     ```
   - Gunakan `code` stabil berbentuk `<domain>.<alasan>` agar frontend tidak bergantung pada string pesan bebas. Pada error 5xx, selalu sembunyikan detail internal/SQL dan catat penyebab aslinya ke log terstruktur berdasarkan `request_id`.

<!-- checklist -->
- [ ] Endpoint unggah berkas menerbitkan Presigned URL berumur pendek dengan validasi ukuran/tipe dan verifikasi pasca-unggah
- [ ] Semua endpoint daftar memiliki `limit` default dan maksimum dengan `ORDER BY` deterministik (Cursor untuk jalur panas, Offset bila butuh nomor halaman)
- [ ] Seluruh error API dikembalikan dalam format `application/problem+json` (RFC 9457) dengan `code` stabil dan `request_id` tanpa membocorkan detail internal
