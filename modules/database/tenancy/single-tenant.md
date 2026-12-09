---
id: database/tenancy/single-tenant
domain: database
group: tenancy
title: Single-Tenant
description: Satu organisasi/platform bersama tanpa kolom tenant_id global, dengan isolasi kepemilikan per user_id
order: 50
conflicts:
  - database/tenancy/multi-tenant
---

## Model Tenancy: Single-Tenant

1. **Kesederhanaan Skema Tanpa `tenant_id`:**
   - Tabel bisnis tidak perlu menyertakan kolom `tenant_id` berulang; isolasi data ditegakkan di level kepemilikan pengguna (`user_id` / `owner_id`) dan peran (RBAC).
   - Tetap pastikan setiap endpoint yang mengakses resource pribadi memeriksa `resource.user_id === actor.id` (kecuali peran admin yang diaudit) agar tidak terjadi kerentanan IDOR (*Insecure Direct Object Reference*).

<!-- checklist -->
- [ ] Seluruh query resource pribadi memverifikasi kepemilikan `user_id` / peran aktor untuk mencegah IDOR
