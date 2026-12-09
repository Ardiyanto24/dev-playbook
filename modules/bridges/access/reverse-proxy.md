---
id: bridges/access/reverse-proxy
domain: bridge
group: access
title: Reverse Proxy Same-Origin (/api/*)
description: Frontend dan backend disajikan di bawah satu domain origin melalui reverse proxy dengan prefix /api/* tanpa CORS lintas-origin
order: 52
conflicts:
  - bridges/access/direct-api
  - bridges/access/bff
  - bridges/access/baas-direct
---

<!-- target: frontend -->
## Jalur Akses Backend: Reverse Proxy Same-Origin (`/api/*`)

1. **Pemanggilan Relatif Same-Origin:**
   - Klien browser memanggil backend memakai path relatif same-origin (mis. `/api/v1/...`) sehingga tidak memicu CORS preflight dan cookie same-origin bekerja mulus.
   - Untuk SSR/RSC di sisi server (mis. Next.js Server Components), gunakan env server-side internal (`INTERNAL_API_URL`, mis. `http://api:8080`) agar tidak memutar lewat internet publik, sambil meneruskan header `Cookie` dan `X-Request-ID` klien saat diperlukan.
   - Bungkus seluruh panggilan di `src/lib/api/` dengan `credentials: "include"` bila memakai cookie sesi.

<!-- checklist -->
- [ ] Panggilan API dari browser memakai path relatif `/api/*` same-origin tanpa URL host terpisah
- [ ] Panggilan dari SSR memakai `INTERNAL_API_URL` internal dengan penerusan header relevan

<!-- target: backend -->
## Konfigurasi Backend di Balik Reverse Proxy Same-Origin

1. **Prefix Konsisten & Trusted Proxy:**
   - Tetapkan kesepakatan jelas apakah reverse proxy memotong prefix `/api` atau meneruskannya utuh ke backend, dan jaga konsisten antara konfigurasi lokal dan produksi.
   - Aktifkan trusted proxy hanya untuk IP/subnet reverse proxy agar IP klien (`X-Forwarded-For`) dan skema (`X-Forwarded-Proto`) terbaca akurat untuk rate limiter, audit log, dan atribut cookie `Secure`.
   - Tidak perlu membuka CORS lintas origin di produksi; cukup verifikasi header `Origin` untuk perlindungan CSRF pada request mutasi berbasis cookie.

<!-- checklist -->
- [ ] Prefix rute `/api/*` sinkron antara konfigurasi backend, dev proxy lokal, dan reverse proxy produksi
- [ ] Backend mempercayai hanya IP/subnet reverse proxy untuk `X-Forwarded-For` dan `X-Forwarded-Proto`

<!-- target: ops -->
## Routing Same-Origin (`/api/*`) di Reverse Proxy

1. **Pemisahan Jalur dalam Satu Host:**
   - Reverse proxy (Caddy/Nginx) meneruskan `/api/*` ke container backend dan seluruh path lainnya ke container frontend di bawah domain yang sama (`https://domain.com`).
   - Pastikan path kesehatan internal (`/metrics`, `/readyz` internal bila tidak dibutuhkan publik) diblokir dari akses publik di level reverse proxy.
   - Port container frontend dan backend tetap privat di internal network; hanya reverse proxy yang mengikat `80`/`443`.

<!-- checklist -->
- [ ] Reverse proxy mengarahkan `/api/*` ke backend dan sisanya ke frontend di bawah satu domain HTTPS
- [ ] Endpoint internal sensitif (seperti `/metrics`) diblokir di reverse proxy dan upstream tidak membuka port publik
