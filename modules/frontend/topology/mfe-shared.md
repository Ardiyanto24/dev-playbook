---
id: frontend/topology/mfe-shared
domain: frontend
group: topology
title: Micro-Frontend dengan Shared Package Terbatas
description: Micro-frontend multi-host/multi-app dengan deployment independen dan paket bersama terbatas khusus UI primitif, kontrak API, dan auth helper
order: 33
conflicts:
  - frontend/topology/single-app
  - frontend/topology/multi-app-monorepo
  - frontend/topology/mfe-isolated
---

## Topologi Frontend: Micro-Frontend dengan Shared Package Terbatas

Menggabungkan deployment independen per MFE dengan konsistensi ketat pada kontrak API, autentikasi, dan primitif UI:

```text
frontend/
├── apps/
│   ├── app-public/          # MFE publik, build & deploy independen
│   ├── app-workspace/       # MFE workspace pengguna, build & deploy independen
│   └── app-admin/           # MFE administrasi, build & deploy independen
└── packages/                # TERBATAS hanya pada kontrak stabil berversi:
    ├── ui/                  # Primitif UI & design tokens
    ├── api-client/          # Klien bertipe hasil generate dari contracts/
    └── auth-client/         # Helper sesi, guard peran, & CSRF Origin check
```

**Aturan tata kelola MFE + Shared Package:**
1. **Dilarang Import Antar-MFE:** `apps/app-public` dilarang keras mengimpor apa pun dari `apps/app-workspace` atau `apps/app-admin`.
2. **Kontrak Stabil & Backward-Compatible di `packages/`:**
   - Setiap perubahan pada `packages/ui`, `packages/api-client`, atau `packages/auth-client` wajib *backward-compatible* (atau memperbarui seluruh MFE konsumen yang terdampak dalam PR terkoordinasi) dan memicu CI seluruh MFE konsumen.
   - Dilarang menaruh state bisnis, routing, atau komponen organism spesifik satu MFE ke dalam `packages/`.
3. **Isolasi Runtime & Sesi:** setiap MFE berjalan di origin/path masing-masing dengan bundle JS terpisah sehingga kode admin tidak pernah ikut terkirim ke pengguna publik.

<!-- checklist -->
- [ ] Tidak ada impor langsung antar aplikasi MFE di `frontend/apps/*`
- [ ] `packages/` hanya memuat primitif UI, klien API tergenerate, dan helper auth yang backward-compatible
- [ ] Perubahan pada `packages/` secara otomatis memicu CI (typecheck, test, build) seluruh MFE konsumen
