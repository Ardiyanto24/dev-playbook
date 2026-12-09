---
id: frontend/deploy/vercel
domain: frontend
group: deploy
title: Deploy Frontend via Vercel
description: Hosting terkelola di Vercel dengan preview deployment per PR, pemisahan env Preview vs Production, dan auto-include platform secrets
order: 81
conflicts:
  - frontend/deploy/docker
  - frontend/deploy/vps-direct
  - frontend/deploy/cloudflare
auto_include:
  - ops/secrets/platform-managed
---

<!-- target: frontend -->
## Target Deploy Frontend: Vercel

1. **Kompatibilitas Serverless / Edge & Root Monorepo:**
   - Setel **Root Directory** proyek Vercel mengarah ke `frontend` (atau folder app terkait) dengan install command `pnpm install --frozen-lockfile` dan build command `pnpm build`.
   - Pastikan seluruh Route Handler dan Server Action tidak bergantung pada penulisan file lokal permanen di disk (filesystem serverless bersifat ephemeral; gunakan object storage via Presigned URL).
   - Tetapkan batas durasi dan ukuran payload request yang wajar agar fungsi serverless tidak mudah timeout.

<!-- checklist -->
- [ ] Build frontend lulus bersih dengan `pnpm build` tanpa ketergantungan pada filesystem lokal yang persisten
- [ ] Root Directory dan perintah build/install monorepo terdokumentasi jelas untuk Vercel

<!-- target: ops -->
## Operasional Hosting Vercel

- Konfigurasikan domain kustom, HTTPS redirect, dan pemisahan Environment Variables tegas antara **Preview** (staging DB/API) dan **Production**.
- Aktifkan perlindungan akses (Deployment Protection) pada URL Preview bila aplikasi menangani data atau tampilan pra-rilis sensitif.
- Rollback produksi dapat dilakukan instan ke deployment sebelumnya yang terverifikasi sehat melalui dashboard/CLI Vercel.

<!-- checklist -->
- [ ] Environment Variables Vercel memisahkan tegas Preview/Staging dan Production (Preview tidak pernah terhubung ke DB produksi)
- [ ] Custom domain HTTPS aktif dan prosedur rollback instan Vercel terverifikasi

<!-- target: git -->
## Alur Preview & Production Deploy (Vercel + GitHub)

- Setiap Pull Request yang menyentuh `frontend/**` mendapat **Preview Deployment** otomatis setelah cek CI (`typecheck`, lint, test) hijau.
- Merge ke branch produksi (`main`) memicu Production Deployment; perubahan env atau konfigurasi proyek Vercel yang menyentuh produksi tetap mengikuti aturan gating persetujuan user.

<!-- checklist -->
- [ ] Cek GitHub Actions (typecheck, lint, test) menjadi gerbang wajib sebelum merge PR yang men-trigger production deploy Vercel
