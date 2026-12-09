---
id: git/versioning/unified
domain: git
group: versioning
title: Unified Versioning (Satu Tag SemVer Monorepo)
description: Satu versi SemVer bersama (vMAJOR.MINOR.PATCH) untuk seluruh monorepo dengan satu CHANGELOG.md terpadu
order: 40
conflicts:
  - git/versioning/scoped
---

## Strategi Tagging & Versioning: Unified (`vMAJOR.MINOR.PATCH`)

1. **Satu Nomor Versi Terpadu:**
   - Seluruh monorepo dirilis menggunakan satu annotated git tag SemVer: **`v<MAJOR>.<MINOR>.<PATCH>`** (contoh: `v1.0.0`, `v1.1.0`, `v1.1.1`).
   - Seluruh image container pada rilis yang sama (mis. `backend:1.1.0`, `frontend:1.1.0`) berbagi nomor versi tag yang identik sehingga mudah dilacak dan di-rollback serentak.
2. **Alur Pembuatan Rilis:**
   - Perbarui `CHANGELOG.md` di root repo (kelompok `Added`, `Changed`, `Fixed`, `Security`) dalam commit persiapan rilis.
   - Pembuatan tag (`git tag -a vX.Y.Z -m "Release vX.Y.Z"`) dan push tag yang memicu deploy produksi **wajib** menunggu izin eksplisit user sesuai aturan gating.

<!-- checklist -->
- [ ] Tag rilis memakai format `vMAJOR.MINOR.PATCH` terpadu dan seluruh artefak/image rilis merujuk versi SemVer yang sama
- [ ] `CHANGELOG.md` diperbarui sebelum tag rilis dibuat, dan pembuatan/push tag rilis selalu menunggu persetujuan eksplisit user
