---
id: bridges/auth/jwt-cookie
domain: bridge
group: auth
title: JWT (Access + Refresh) via HttpOnly Cookie
description: Access token JWT berumur pendek dan refresh token terotasi dikirim melalui cookie HttpOnly dengan proteksi CSRF dan deteksi reuse
order: 61
conflicts:
  - bridges/auth/db-session-cookie
  - bridges/auth/jwt-bearer
  - bridges/auth/managed-oauth-oidc
---

<!-- target: frontend -->
## Autentikasi: JWT via `HttpOnly` Cookie (Frontend)

1. **Penyimpanan & Alur Refresh Transparan:**
   - Access token dan refresh token disimpan sepenuhnya dalam cookie `HttpOnly` dari server; **dilarang** membaca atau menyimpan JWT di `localStorage` atau `sessionStorage`.
   - Klien API pusat (`src/lib/api/client.ts`) menangani respons `401` dengan memanggil endpoint `/auth/refresh` maksimal **1 kali** menggunakan *single-flight lock* (agar beberapa request paralel yang gagal bersamaan tidak memicu badai refresh dan merusak rotasi refresh token).
   - Jika refresh gagal, paksa logout di state klien dan alihkan ke halaman login.

<!-- checklist -->
- [ ] JWT tidak pernah disimpan di `localStorage`/`sessionStorage` dan selalu dikirim melalui cookie `HttpOnly`
- [ ] Interceptor/wrapper klien memakai single-flight lock saat memanggil `/auth/refresh` agar tidak terjadi race condition rotasi token

<!-- target: backend -->
## Autentikasi: JWT (Access + Refresh) via `HttpOnly` Cookie (Backend)

1. **TTL Ketat & Verifikasi Algoritma:**
   - **Access token** berumur pendek (mis. 5–15 menit), berisi klaim minimal (`sub`, `role`, `exp`, `iat`, `iss`, `aud`), tanpa PII sensitif. Verifikasi selalu menetapkan allowlist algoritma eksplisit (`HS256`/`EdDSA`/`RS256`, tolak `alg: none`).
   - **Refresh token** berumur lebih panjang (mis. 7–30 hari), disimpan **hash-nya** di database (`refresh_tokens`), terikat ke `family_id`, dan membatasi `Path` cookie khusus ke endpoint `/auth/refresh`.
2. **Rotasi Refresh Token & Reuse Detection:**
   - Setiap pemanggilan `/auth/refresh` wajib merotasi refresh token lama menjadi token baru dan menandai token lama sudah terpakai.
   - Jika token lama yang sudah terpakai digunakan kembali (*reuse detected*), segera cabut seluruh keluarga sesi (`family_id`) untuk menghentikan pembajakan token.
   - Atur atribut cookie `HttpOnly`, `Secure` (produksi), `SameSite=Lax`, serta verifikasi header `Origin` pada semua request mutasi.

<!-- checklist -->
- [ ] Access token berumur pendek (<= 15 menit) dengan validasi algoritma eksplisit, issuer, dan audience
- [ ] Refresh token disimpan sebagai hash di DB dengan rotasi per pakai dan pencabutan seluruh keluarga sesi saat reuse terdeteksi
- [ ] Semua cookie token memakai `HttpOnly`, `Secure` (prod), `SameSite=Lax`, dan mutasi dilindungi verifikasi `Origin`/CSRF
