---
id: database/deletion/hard-delete
domain: database
group: deletion
title: Hard Delete + Anonimisasi Akun
description: Penghapusan fisik langsung untuk entitas biasa dengan aturan FK eksplisit, disertai anonimisasi akun (bukan soft-delete global) untuk entitas historis/finansial
order: 56
conflicts:
  - database/deletion/soft-delete
---

## Pola Penghapusan Data: Hard Delete + Anonimisasi Akun

1. **Hard Delete Eksplisit & Kebijakan Foreign Key:**
   - Entitas biasa (draft, sesi kedaluwarsa, token, item konfigurasi) dihapus fisik dengan `DELETE` tanpa membawa beban `WHERE deleted_at IS NULL` di setiap query.
   - Definisikan aksi `ON DELETE` secara sadar di setiap foreign key: gunakan `ON DELETE RESTRICT` untuk entitas yang punya catatan finansial/historis (agar tidak terhapus tak sengaja), `ON DELETE CASCADE` hanya untuk data anak murni (mis. `order_items`, `sessions`), atau `ON DELETE SET NULL` untuk referensi opsional.
2. **Anonimisasi untuk Penghapusan Akun (Entitas Historis):**
   - Jika pengguna menghapus akun sementara catatan transaksi/order/audit harus tetap ada demi akuntansi, lakukan **anonimisasi** pada baris `users`: ubah `status = 'deleted'`, ganti `email` ke placeholder acak non-valid, kosongkan kolom PII (`full_name`, `phone`, `password_hash`), isi `anonymized_at = now()`, dan cabut seluruh sesi serta token aktif dalam satu transaksi.

<!-- checklist -->
- [ ] Setiap foreign key menentukan perilaku `ON DELETE` secara eksplisit (`RESTRICT`, `CASCADE`, atau `SET NULL`) sesuai kebutuhan bisnis
- [ ] Data finansial/audit terlindungi `ON DELETE RESTRICT` dan penghapusan akun memakai anonimisasi PII + pencabutan sesi dalam 1 transaksi
