---
id: ops/proxy/caddy
domain: ops
group: proxy
title: Reverse Proxy Caddy
description: Reverse proxy VPS berbasis Caddy dengan auto-HTTPS/TLS, header forwarding aman, dan pemisahan jalur layanan
order: 20
conflicts:
  - ops/proxy/nginx
  - ops/proxy/none
---

## Reverse Proxy VPS: Caddy

1. **TLS Otomatis & Keamanan Header:**
   - Simpan konfigurasi di `ops/proxy/Caddyfile` dan mount sebagai read-only (`:ro`) ke container Caddy.
   - Biarkan Caddy mengelola penerbitan dan perpanjangan sertifikat TLS (Let's Encrypt) secara otomatis pada port `80` dan `443`, serta alihkan `www.domain.com` ke apex (atau sebaliknya) secara konsisten.
   - Tambahkan security headers dasar (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) dan hapus header `Server` internal.
2. **Routing & Forwarding Header:**
   - Arahkan trafik hanya ke layanan upstream di jaringan internal Docker (mis. `reverse_proxy frontend:3000` atau `handle /api/* { reverse_proxy api:8080 }` sesuai strategi jalur akses BE-FE).
   - Caddy meneruskan `X-Forwarded-For` dan `X-Forwarded-Proto` secara bawaan; pastikan upstream mempercayai hanya subnet/IP container Caddy sebagai trusted proxy dan meneruskan `X-Request-ID`.
   - Jangan mempublikasikan port upstream langsung ke host (`ports:` hanya boleh ada di layanan Caddy pada `docker-compose.prod.yml`).

<!-- checklist -->
- [ ] `ops/proxy/Caddyfile` di-mount read-only dengan HTTPS otomatis, security headers, dan pengalihan host konsisten
- [ ] Hanya container Caddy yang mengekspos port `80`/`443` publik di `docker-compose.prod.yml`
- [ ] Upstream hanya mempercayai IP/subnet Caddy untuk `X-Forwarded-For` dan routing sesuai jalur akses BE-FE yang dipilih
