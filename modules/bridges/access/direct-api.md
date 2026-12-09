---
id: bridges/access/direct-api
domain: bridge
group: access
title: Direct API (+ CORS)
description: Browser memanggil endpoint API backend secara langsung lintas-origin dengan kebijakan CORS ketat
order: 50
conflicts:
  - bridges/access/bff
  - bridges/access/reverse-proxy
  - bridges/access/baas-direct
---

<!-- target: frontend -->
## Jalur Akses Backend: Direct API (+ CORS)

1. **Konfigurasi Base URL & Klien Terpusat:**
   - Simpan alamat API publik hanya pada variabel publik (`VITE_API_BASE_URL` / `NEXT_PUBLIC_API_BASE_URL`) yang divalidasi saat startup.
   - Seluruh panggilan HTTP ke backend wajib melalui satu wrapper klien di `src/lib/api/client.ts` (menangani base URL, header `Accept: application/json`, header autentikasi/credentials, timeout, dan penerjemahan `application/problem+json`).
   - Dilarang memanggil `fetch(...)` mentah dengan URL hardcoded tersebar di komponen UI.

<!-- checklist -->
- [ ] Seluruh pemanggilan API melewati klien terpusat di `src/lib/api/` dengan base URL dari variabel publik tervalidasi
- [ ] Tidak ada URL API hardcoded atau `fetch` mentah tersebar di komponen UI

<!-- target: backend -->
## Jalur Akses Direct API & Kebijakan CORS Ketat

1. **CORS Allowlist Eksplisit:**
   - Konfigurasikan middleware CORS menggunakan daftar putih origin dari konfigurasi env (`CORS_ALLOWED_ORIGINS`, mis. `https://app.domain.com`).
   - **Garis merah keamanan:** dilarang memasang `Access-Control-Allow-Origin: *` bersamaan dengan `Access-Control-Allow-Credentials: true`.
   - Batasi `AllowedMethods` (`GET, POST, PUT, PATCH, DELETE, OPTIONS`), `AllowedHeaders` (`Authorization`, `Content-Type`, `Idempotency-Key`, `X-Request-ID`), dan set `MaxAge` untuk mengurangi overhead preflight.
2. **Keamanan Endpoint Publik:**
   - Terapkan rate limiting per IP/akun pada endpoint autentikasi dan mutasi, serta pastikan trusted proxy diset tepat agar IP klien asli terbaca benar.

<!-- checklist -->
- [ ] Middleware CORS memakai allowlist origin dari env (tidak pernah wildcard `*` saat memakai credentials)
- [ ] Daftar method/header CORS dibatasi ketat dan endpoint publik dilindungi rate limiting

<!-- target: ops -->
## Eksposur Jaringan Direct API di Ops

1. **Routing Subdomain / Host API:**
   - Reverse proxy meneruskan host API publik (mis. `api.domain.com`) ke container backend di jaringan internal melalui HTTPS/TLS penuh.
   - Pastikan nilai `CORS_ALLOWED_ORIGINS` di `.env.prod` cocok persis dengan origin frontend produksi (termasuk skema `https://`, tanpa trailing slash).

<!-- checklist -->
- [ ] Reverse proxy meneruskan host API lewat HTTPS ke container backend internal tanpa membuka port backend langsung ke `0.0.0.0`
- [ ] `CORS_ALLOWED_ORIGINS` di konfigurasi staging dan produksi sesuai persis dengan origin frontend masing-masing
