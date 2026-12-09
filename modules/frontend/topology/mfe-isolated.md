---
id: frontend/topology/mfe-isolated
domain: frontend
group: topology
title: Micro-Frontend Terisolasi Penuh (Zero Internal Shared Package)
description: Beberapa aplikasi frontend otonom penuh tanpa shared package internal antar-app agar deployment dan upgrade framework 100% independen
order: 32
conflicts:
  - frontend/topology/single-app
  - frontend/topology/multi-app-monorepo
  - frontend/topology/mfe-shared
---

## Topologi Frontend: Micro-Frontend Terisolasi Penuh

Setiap micro-frontend (`frontend/apps/<mfe>/`) adalah aplikasi otonom penuh tanpa ketergantungan kode internal terhadap MFE lain:

```text
frontend/
├── apps/
│   ├── shell/               # Shell / router host (atau routing di level reverse proxy/edge)
│   ├── app-a/               # Mandiri penuh: package.json, UI, lock/build, deploy sendiri
│   └── app-b/               # Mandiri penuh: boleh berbeda versi library minor/major
```

**Aturan disiplin isolasi penuh:**
1. **Dilarang Membuat Shared Package Internal Antar-MFE:** jangan membuat folder `packages/` internal yang diimpor bersama secara langsung oleh beberapa MFE, karena shared package internal mematahkan independensi upgrade dan rilis.
2. **Komunikasi & Integrasi Berbasis Kontrak Publik:**
   - Integrasi antar-MFE hanya dilakukan melalui batas longgar yang terdefinisi jelas: navigasi URL / query params, reverse proxy routing per path/subdomain, custom DOM events terversi, atau kontrak API backend.
   - Konsistensi tampilan dijaga melalui **design tokens CSS** (atau paket design system berversi yang dirilis independen via registry, bukan coupling kode mentah langsung).
3. **Fail Isolation:** kegagalan runtime atau deploy pada satu MFE tidak boleh merobohkan MFE lain; pasang error boundary di host/shell jika ada komposisi runtime.

<!-- checklist -->
- [ ] Tidak ada shared package internal maupun impor silang kode antar direktori MFE di `frontend/apps/*`
- [ ] Setiap MFE memiliki pipeline build, test, dan deployment yang 100% independen
- [ ] Integrasi antar-MFE hanya melalui batas URL, kontrak API, atau event terversi dengan isolasi error
