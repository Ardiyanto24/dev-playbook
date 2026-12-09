---
id: git/branching/main-staging
domain: git
group: branching
title: Branching main + staging
description: Alur dua branch persisten (main untuk produksi, staging untuk integrasi) dengan feature branch pendek dari staging
order: 20
conflicts:
  - git/branching/trunk-main
---

## Strategi Branching: `main` + `staging`

```text
main (produksi, selalu stabil & terlindungi)
  ▲
  └── PR rilis (setelah staging terverifikasi)
staging (integrasi, auto-deploy ke lingkungan staging)
  ▲
  └── PR fitur pendek (feat/*, fix/*, chore/*)
```

1. **Aturan Branch & Proteksi:**
   - **`main` (produksi):** terlindungi penuh; tidak boleh push langsung. Hanya menerima merge dari `staging` (setelah lulus QA/smoke test) atau branch `hotfix/*` darurat yang kemudian wajib di-sync balik ke `staging`.
   - **`staging` (integrasi):** terlindungi; semua perubahan normal dibuat lewat feature branch pendek dari `staging` terbaru (`feat/<scope>/<ringkas>`, `fix/<scope>/<ringkas>`, `chore/<scope>/<ringkas>`) dan masuk lewat Pull Request yang lolos seluruh cek CI.
   - Hapus feature branch segera setelah di-merge agar daftar branch tetap bersih dan tidak ada branch panjang yang menumpuk konflik.

<!-- checklist -->
- [ ] Feature branch baru dibuat dari `staging` terbaru dengan umur pendek dan masuk melalui Pull Request ber-CI hijau
- [ ] Tidak ada push langsung ke `main` maupun `staging`; `hotfix/*` dari `main` selalu disinkronkan kembali ke `staging`
