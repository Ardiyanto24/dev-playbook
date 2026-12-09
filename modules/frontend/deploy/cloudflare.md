---
id: frontend/deploy/cloudflare
domain: frontend
group: deploy
title: Deploy Frontend via Cloudflare Pages / Workers
description: Hosting edge global memakai Cloudflare Pages atau Workers (OpenNext/Wrangler) dengan pemisahan env Preview vs Production dan auto-include platform secrets
order: 83
conflicts:
  - frontend/deploy/docker
  - frontend/deploy/vercel
  - frontend/deploy/vps-direct
auto_include:
  - ops/secrets/platform-managed
---

<!-- target: frontend -->
## Target Deploy Frontend: Cloudflare Pages / Workers

1. **Kompatibilitas Runtime Edge / Workerd:**
   - **SPA / Static (Vite / Native Web):** output `dist/` dideploy ke Cloudflare Pages/Workers Static Assets; sediakan file `_headers` (security headers + `Cache-Control` aset ber-hash) dan `_redirects` / fallback SPA bila diperlukan.
   - **Next.js di Cloudflare:** gunakan adapter resmi (`@opennextjs/cloudflare`) dengan konfigurasi `wrangler.jsonc` / `wrangler.toml` ter-commit, aktifkan `nodejs_compat` bila memakai API Node kompatibel, dan **hindari** ketergantungan pada native binary OS atau penulisan filesystem lokal.
   - Jaga ukuran bundle Worker tetap ramping agar batas CPU time dan ukuran bundle Cloudflare tidak terlampaui.

<!-- checklist -->
- [ ] Konfigurasi `wrangler.jsonc`/`wrangler.toml` atau `_headers` ter-commit dan kode bebas dari ketergantungan filesystem lokal atau native binary OS
- [ ] Build frontend lulus bersih dengan `pnpm install --frozen-lockfile && pnpm build`

<!-- target: ops -->
## Operasional Cloudflare Pages / Workers

- Kelola secret server/Worker menggunakan `wrangler secret put` (atau dashboard Cloudflare) dengan pemisahan environment **Preview/Staging** vs **Production** secara ketat.
- **Dilarang** menaruh secret pada `[vars]` di `wrangler.toml`/`wrangler.jsonc` karena file tersebut di-commit ke Git (`[vars]` hanya untuk konfigurasi publik/non-rahasia).
- Aktifkan Cloudflare Access (atau proteksi autentikasi) pada URL Preview bila proyek berisi fitur/data internal pra-rilis, dan gunakan fitur rollback deployment Cloudflare untuk pemulihan cepat.

<!-- checklist -->
- [ ] Tidak ada secret di `wrangler.toml`/`wrangler.jsonc`; seluruh secret produksi/staging dikelola via Wrangler Secrets terpisah per environment
- [ ] Custom domain, HTTPS strict mode, dan prosedur rollback deployment Cloudflare terverifikasi

<!-- target: git -->
## Alur Preview & Production Deploy (Cloudflare + GitHub Actions)

- Setiap Pull Request yang mengubah `frontend/**` lulus cek `typecheck`, lint, test, dan build di GitHub Actions sebelum mendapat Preview Deployment.
- Deploy produksi ke Cloudflare menggunakan token API berizin minimum (`CLOUDFLARE_API_TOKEN`) di GitHub Environment Secrets `production` hanya pada rilis resmi / merge terotorisasi.

<!-- checklist -->
- [ ] Token `CLOUDFLARE_API_TOKEN` disimpan di GitHub Environment Secrets dengan hak akses minimum dan PR wajib lolos seluruh cek CI sebelum merge
