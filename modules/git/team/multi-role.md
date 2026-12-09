---
id: git/team/multi-role
domain: git
group: team
title: Tim Multi-Role (CODEOWNERS & Review Lintas Domain)
description: Kepemilikan kode per path melalui .github/CODEOWNERS dengan review wajib lintas peran untuk kontrak, skema DB, dan infrastruktur
order: 31
conflicts:
  - git/team/solo
---

## Skala Tim & Alur PR: Multi-Role (`CODEOWNERS`)

1. **Template Kepemilikan Path (`.github/CODEOWNERS`):**
   ```text
   # Database & Migrasi
   /db/migrations/        @org/db-owners @org/backend-owners
   /db/queries/           @org/db-owners @org/backend-owners
   /db/seed/              @org/db-owners

   # Kontrak API (lintas BE & FE)
   /contracts/            @org/backend-owners @org/frontend-owners

   # Backend & Frontend
   /backend/              @org/backend-owners
   /frontend/             @org/frontend-owners

   # Infrastruktur, Secrets & CI
   /ops/                  @org/ops-owners @org/backend-owners
   /.github/workflows/    @org/ops-owners
   ```
2. **Aturan Review Lintas Domain:**
   - PR yang menyentuh **`contracts/`** wajib disetujui pemilik **Backend + Frontend** (prioritas review <= 1 hari kerja agar tidak memblokir pekerjaan paralel).
   - PR yang menyentuh **`db/migrations/`** atau query jalur panas wajib disetujui pemilik **DB/Backend** beserta bukti uji migrasi/hak akses.
   - PR yang menyentuh **`ops/`** atau konfigurasi keamanan wajib mencantumkan perubahan variabel `.env.example` dan dampak deploy/rollback di deskripsi PR.
   - Jaga ukuran PR di bawah ~400 baris diff efektif agar review tetap teliti dan tidak sekadar "LGTM".

<!-- checklist -->
- [ ] `.github/CODEOWNERS` mendefinisikan pemilik wajib untuk `db/`, `contracts/`, `backend/`, `frontend/`, dan `ops/`
- [ ] Perubahan lintas domain (kontrak, migrasi DB, atau konfigurasi `ops/`) mendapatkan persetujuan pemilik domain terdampak sebelum merge
- [ ] Ukuran PR dijaga ringkas dengan deskripsi dampak migrasi, env baru, dan bukti uji
