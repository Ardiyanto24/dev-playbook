---
id: database/addons/audit-log-ledger
domain: database
group: addons
title: Append-Only Audit Log & Ledger
description: Tabel jejak audit dan buku besar finansial bersifat append-only dengan REVOKE UPDATE/DELETE serta trigger anti-modifikasi
order: 87
---

<!-- target: database -->
## Add-on Database: Append-Only Audit Log & Ledger

1. **Perlindungan Ganda Anti-Modifikasi (Immutability):**
   - Tabel `audit_logs` dan `ledger_entries` bersifat **hanya-tambah (*append-only*)**. Koreksi nilai finansial tidak pernah dilakukan dengan `UPDATE` atau `DELETE`, melainkan dengan menambahkan baris baru bertipe `adjustment`/`reversal` yang merujuk entri asli.
   - **Lapisan 1 (Hak Akses):** cabut (`REVOKE UPDATE, DELETE, TRUNCATE`) atas tabel audit & ledger dari seluruh role aplikasi runtime.
   - **Lapisan 2 (Trigger DB):** pasang trigger `BEFORE UPDATE OR DELETE` yang selalu melempar exception (`RAISE EXCEPTION 'append-only table cannot be modified'`) sehingga bahkan kesalahan skrip admin/service tidak dapat mengubah sejarah.
   - Sertakan kolom `idempotency_key text UNIQUE` pada tabel ledger agar retry webhook/job tidak pernah mencatat mutasi ganda.

<!-- checklist -->
- [ ] `UPDATE`, `DELETE`, dan `TRUNCATE` pada tabel audit/ledger dicabut dari role aplikasi dan dicegah oleh trigger DB
- [ ] Tabel ledger memiliki `idempotency_key` unik dan koreksi dilakukan dengan baris reversal baru (bukan edit baris lama)

<!-- target: backend -->
## Pencatatan Audit Log & Ledger Atomik di Backend

- Setiap perubahan sensitif (akses admin ke data pribadi, perubahan peran/izin, persetujuan penarikan dana, perubahan pengaturan sistem, pencabutan sesi) **wajib** menulis baris `audit_logs` **di dalam transaksi database yang sama** dengan mutasi utamanya (mencatat `actor_id`, `action`, `entity_type`, `entity_id`, `ip_address`, `request_id`, dan ringkasan `metadata` bebas secret).
- Entri `ledger_entries` (debit/kredit) selalu ditulis atomik dalam transaksi yang sama dengan perubahan status order/payout menggunakan `SELECT ... FOR UPDATE` pada baris pemilik saldo untuk mencegah saldo minus ganda.

<!-- checklist -->
- [ ] Pencatatan `audit_logs` dan `ledger_entries` dijalankan dalam transaksi DB yang sama dengan mutasi bisnisnya
- [ ] Metadata audit log bebas dari password, token, atau nilai secret mentah

<!-- target: ops -->
## Retensi & Integritas Backup Audit/Ledger

- Arsip backup database wajib melindungi retensi tabel audit & ledger sesuai kebutuhan kepatuhan/akuntansi, dan akses langsung ke shell DB produksi dibatasi hanya untuk prosedur darurat yang tercatat.

<!-- checklist -->
- [ ] Kebijakan retensi backup dan kontrol akses shell DB produksi terdokumentasi di `ops/`
