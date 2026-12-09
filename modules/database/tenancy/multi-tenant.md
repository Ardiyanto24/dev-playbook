---
id: database/tenancy/multi-tenant
domain: database
group: tenancy
title: Multi-Tenant (Shared DB + tenant_id)
description: Isolasi data antar organisasi/workspace dengan kolom tenant_id wajib terindeks, filter di setiap query/policy, dan uji lintas-tenant
order: 51
conflicts:
  - database/tenancy/single-tenant
---

## Model Tenancy: Multi-Tenant (`tenant_id` Wajib)

1. **Kolom & Indeks `tenant_id`:**
   - Setiap tabel milik tenant wajib memiliki kolom `tenant_id uuid NOT NULL REFERENCES tenants(id)` dan meletakkan `tenant_id` sebagai **kolom terdepan pada indeks komposit** (`(tenant_id, created_at DESC)`, `(tenant_id, slug)`) serta unique constraint (`UNIQUE (tenant_id, email)`).
   - Foreign key antar tabel tenant sebaiknya memakai composite FK `(tenant_id, ref_id)` bila berisiko tinggi agar baris dari Tenant A mustahil merujuk baris milik Tenant B.
2. **Isolasi Query & Sumber `tenant_id`:**
   - **Garis merah keamanan:** nilai `tenant_id` **selalu** diambil dari sesi/JWT terverifikasi di server (atau keanggotaan organisasi yang tervalidasi), **dilarang keras** mempercayai `tenant_id` mentah dari request body/query klien.
   - Setiap query baca, ubah, dan hapus wajib menyertakan `WHERE tenant_id = $tenant_id` (dan diperkuat policy RLS bila RLS aktif).
   - Tulis **uji negatif lintas-tenant**: verifikasi pengguna Tenant A mendapat `404`/`403` dan 0 baris saat mengakses ID valid milik Tenant B.

<!-- checklist -->
- [ ] Setiap tabel milik tenant memiliki `tenant_id NOT NULL` sebagai kolom terdepan pada indeks dan unique constraint
- [ ] `tenant_id` selalu berasal dari konteks auth terverifikasi di server, bukan dari input body/query klien
- [ ] Seluruh query menyertakan filter `tenant_id` dan terdapat uji negatif akses lintas-tenant
