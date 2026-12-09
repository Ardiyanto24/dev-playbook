---
id: git/versioning/scoped
domain: git
group: versioning
title: Scoped Versioning (Tag Independen per Unit)
description: Versi SemVer independen per layanan atau aplikasi monorepo (backend@1.0.0, frontend/web@1.0.0) dengan changelog terkelompok per unit
order: 41
conflicts:
  - git/versioning/unified
---

## Strategi Tagging & Versioning: Scoped (`<unit>@MAJOR.MINOR.PATCH`)

Cocok untuk monorepo dengan beberapa aplikasi frontend (multi-app/MFE) atau beberapa layanan backend (microservices) yang memiliki jadwal rilis berbeda:

1. **Format Tag Eksplisit per Unit:**
   ```text
   backend@<semver>             # contoh: backend@1.4.0
   backend/billing@<semver>     # contoh (microservices): backend/billing@2.1.0
   frontend/web@<semver>        # contoh (multi-app/MFE): frontend/web@1.2.3
   frontend/admin@<semver>      # contoh: frontend/admin@1.0.5
   ```
   - Setiap tag hanya memicu pipeline build & deploy produksi untuk unit terkait sehingga perubahan minor pada `frontend/admin` tidak me-restart `backend` atau `frontend/web`.
   - Image container produksi merujuk tag versi unit tersebut (`{registry}/frontend-web:1.2.3`), tidak pernah `:latest`.
2. **Changelog & Gating Rilis:**
   - Catat perubahan rilis di `CHANGELOG.md` per unit (atau seksi per unit pada `CHANGELOG.md` induk) sebelum membuat tag.
   - Pembuatan dan push git tag rilis produksi tetap **wajib** menunggu persetujuan eksplisit user sesuai aturan gating.

<!-- checklist -->
- [ ] Tag rilis mengikuti pola `<unit>@MAJOR.MINOR.PATCH` dan hanya memicu deploy produksi unit terkait
- [ ] Image container produksi dipin ke versi SemVer unit masing-masing (tanpa `:latest`) dan pembuatan tag selalu menunggu izin eksplisit user
