---
id: ops/proxy/none
domain: ops
group: proxy
title: Tanpa Reverse Proxy VPS (Platform Edge Managed)
description: Tidak mengelola reverse proxy mandiri di VPS karena seluruh terminasi TLS dan routing ditangani platform hosting terkelola
order: 22
conflicts:
  - ops/proxy/caddy
  - ops/proxy/nginx
---

## Reverse Proxy: Dikelola Penuh oleh Platform Hosting

Proyek ini tidak mengoperasikan reverse proxy VPS (Caddy/Nginx) secara mandiri karena terminasi TLS, CDN, dan edge routing ditangani langsung oleh platform hosting (mis. Vercel, Cloudflare, atau BaaS terkelola):

1. **Konfigurasi Keamanan Edge:**
   - Pastikan HTTPS redirect dan HSTS aktif di pengaturan domain platform hosting.
   - Definisikan security headers (`X-Content-Type-Options`, `Referrer-Policy`, `CSP` / `frame-ancestors`) langsung di konfigurasi aplikasi (`next.config.ts` / `_headers`).
2. **Disiplin Domain & CORS:**
   - Kelola custom domain dan DNS (apex vs `www` redirect) di panel platform/DNS dengan catatan konfigurasi ringkas di `ops/`.
   - Jangan menambahkan container Nginx/Caddy tambahan di `ops/` kecuali arsitektur di-reconfigure untuk menambah layanan VPS mandiri.

<!-- checklist -->
- [ ] HTTPS redirect, custom domain, dan security headers terkonfigurasi di aplikasi atau panel platform hosting
- [ ] Tidak ada file konfigurasi reverse proxy VPS usang/yatim di folder `ops/`
