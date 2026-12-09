---
id: frontend/deploy/docker
domain: frontend
group: deploy
title: Deploy Frontend via Docker
description: Packaging frontend sebagai container Docker multi-stage non-root (Next.js standalone atau static Vite) di belakang reverse proxy VPS
order: 80
conflicts:
  - frontend/deploy/vercel
  - frontend/deploy/vps-direct
  - frontend/deploy/cloudflare
---

<!-- target: frontend -->
## Target Deploy Frontend: Docker

1. **Build Produksi Siap Container:**
   - **Next.js:** aktifkan `output: "standalone"` di `next.config.ts` agar image runtime hanya menyalin `.next/standalone`, `.next/static`, dan `public/` tanpa seluruh `node_modules`.
   - **React + Vite (SPA):** hasil build `dist/` disajikan oleh web server statis ringan non-root (mis. Nginx unprivileged / Caddy static) dengan fallback SPA `try_files $uri /index.html` serta header `Cache-Control: public, max-age=31536000, immutable` untuk aset ber-hash dan `no-cache` untuk `index.html`.
   - Ingat: variabel publik build-time (`NEXT_PUBLIC_*` / `VITE_*`) disematkan saat `build`, sedangkan variabel server-side (`API_URL`, secret BFF) disuntikkan hanya saat runtime container.

<!-- checklist -->
- [ ] Konfigurasi build produksi siap container (Next.js `output: "standalone"` atau SPA static fallback + cache header aset ber-hash)
- [ ] Tidak ada rahasia server yang masuk ke tahap build `Dockerfile` (`ARG`/`ENV`)

<!-- target: ops -->
## Operasional Container Frontend di VPS

- Bangun `frontend/Dockerfile` memakai multi-stage build, non-root user, `.dockerignore` lengkap, pin versi Node (`node:22-slim`), dan `HEALTHCHECK` menuju endpoint ringan.
- Pasang layanan `frontend` di `ops/docker-compose.prod.yml` pada internal Docker network (tanpa membuka port host langsung ke publik) di belakang reverse proxy.
- Gunakan tag image SemVer eksplisit pada produksi dan siapkan rollback instan ke tag sebelumnya.

<!-- checklist -->
- [ ] `frontend/Dockerfile` memakai multi-stage build, non-root user, `HEALTHCHECK`, dan tidak membuka port langsung ke `0.0.0.0`

<!-- target: git -->
## CI/CD Build & Push Image Frontend

- Workflow CI/CD membangun dan mendorong image frontend ber-tag SemVer (`{registry}/frontend:{semver}`) hanya saat path `frontend/**` (atau `contracts/**`) berubah, dan deploy produksi hanya berjalan lewat tag rilis atau persetujuan eksplisit.

<!-- checklist -->
- [ ] Pipeline CI/CD membangun image Docker frontend dengan tag SemVer (bukan `:latest`) saat `frontend/**` berubah
