---
id: ops/proxy/nginx
domain: ops
group: proxy
title: Reverse Proxy Nginx
description: Reverse proxy VPS berbasis Nginx dengan TLS ketat, forwarding header eksplisit, batas upload, dan kontrol buffering
order: 21
conflicts:
  - ops/proxy/caddy
  - ops/proxy/none
---

## Reverse Proxy VPS: Nginx

1. **TLS, Keamanan & Batas Request:**
   - Simpan konfigurasi di `ops/proxy/nginx.conf` (plus `conf.d/*.conf`), jalankan `nginx -t` sebagai verifikasi di CI/sebelum reload.
   - Aktifkan TLS 1.2/1.3 dengan perpanjangan sertifikat otomatis (Certbot/ACME), redirect HTTP `80` ke HTTPS `443`, `server_tokens off;`, serta `client_max_body_size` eksplisit sesuai kebutuhan endpoint.
   - Pasang security headers (`Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`) secara konsisten.
2. **Forwarding Header & Timeout Upstream:**
   - Setiap blok `proxy_pass` wajib menyetel header forwarding eksplisit:
     ```nginx
     proxy_set_header Host $host;
     proxy_set_header X-Real-IP $remote_addr;
     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
     proxy_set_header X-Forwarded-Proto $scheme;
     proxy_set_header X-Request-ID $request_id;
     ```
   - Gunakan `proxy_http_version 1.1;`, `proxy_set_header Connection "";` (keep-alive ke upstream), dan tetapkan `proxy_connect_timeout`, `proxy_read_timeout`, serta `proxy_send_timeout` secara eksplisit.
   - Ekspos hanya port `80`/`443` pada container Nginx; layanan backend/frontend/DB tetap berada di internal network.

<!-- checklist -->
- [ ] Konfigurasi Nginx lolos `nginx -t`, menonaktifkan `server_tokens`, menerapkan TLS 1.2/1.3, dan membatasi `client_max_body_size`
- [ ] Setiap blok `proxy_pass` menyetel `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Request-ID`, serta timeout upstream eksplisit
- [ ] Layanan upstream dan database tetap berada di jaringan privat tanpa port publik
