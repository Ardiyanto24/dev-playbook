---
id: database/deletion/soft-delete
domain: database
group: deletion
title: Soft Delete (deleted_at + Partial Unique Index)
description: Penghapusan logis memakai deleted_at dengan indeks unik parsial, konsistensi filter query, dan prosedur anonimisasi PII akun
order: 55
conflicts:
  - database/deletion/hard-delete
---

## Pola Penghapusan Data: Soft Delete (`deleted_at`)

1. **Kolom & Indeks Unik Parsial:**
   - Entitas bisnis yang butuh pemulihan atau jejak referensi historis memakai kolom `deleted_at timestamptz NULL` (atau ISO UTC nullable di SQLite).
   - **Aturan indeks unik wajib:** jangan membuat `UNIQUE (email)` atau `UNIQUE (slug)` polos karena nilai milik baris yang sudah dihapus akan memblokir pendaftaran ulang. Gunakan **partial unique index**:
     ```sql
     CREATE UNIQUE INDEX idx_users_email_active ON users (email) WHERE deleted_at IS NULL;
     ```
2. **Disiplin Filter, FK & Anonimisasi PII:**
   - Seluruh query aktif wajib menyertakan `WHERE deleted_at IS NULL`; hindari `ON DELETE CASCADE` mentah pada tabel ber-soft-delete dan tangani relasi anak secara eksplisit di dalam transaksi.
   - **Penghapusan Akun & PII:** soft delete saja **tidak cukup** untuk penghapusan akun pengguna (kepatuhan privasi). Tetap kosongkan/anonimkan PII (`email`, `full_name`, `phone`, `password_hash`), cabut semua sesi/token, dan isi `deleted_at`/`anonymized_at` agar catatan transaksi historis tetap utuh tanpa menyimpan data pribadi.

<!-- checklist -->
- [ ] Semua constraint unik pada tabel ber-soft-delete memakai partial unique index (`WHERE deleted_at IS NULL`)
- [ ] Seluruh query data aktif konsisten memfilter `deleted_at IS NULL`
- [ ] Penghapusan akun melakukan anonimisasi PII dan pencabutan sesi, bukan sekadar mengisi `deleted_at`
