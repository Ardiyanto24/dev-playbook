---
id: bridges/auth/jwt-bearer
domain: bridge
group: auth
title: JWT via Header Authorization Bearer
description: Autentikasi stateless berbasis Access JWT pada header Authorization Bearer untuk SPA Direct API atau klien non-browser
order: 62
conflicts:
  - bridges/auth/db-session-cookie
  - bridges/auth/jwt-cookie
  - bridges/auth/managed-oauth-oidc
---

<!-- target: frontend -->
## Autentikasi: JWT `Authorization: Bearer` (Frontend)

1. **Manajemen Token Aman di Klien:**
   - Simpan **Access Token** di memori aplikasi (state/module memory) selama memungkinkan agar tidak mudah dicuri XSS lintas-sesi; bila aplikasi ringan butuh persistensi refresh, usahakan refresh token lewat `HttpOnly` cookie atau minimalisasi risiko XSS secara ketat (tanpa `dangerouslySetInnerHTML`, CSP ketat).
   - Lampirkan header `Authorization: Bearer <access_token>` hanya di satu titik (`src/lib/api/client.ts`) dan hanya ke origin API resmi (jangan pernah mengirim header `Authorization` ke domain pihak ketiga).
   - Bersihkan token sepenuhnya saat logout atau saat refresh mengembalikan `401`.

<!-- checklist -->
- [ ] Header `Authorization: Bearer` hanya dilampirkan oleh klien API terpusat menuju host API resmi
- [ ] Access token dibersihkan tuntas saat logout/kedaluwarsa dan risiko XSS diminimalkan (tanpa raw HTML injection)

<!-- target: backend -->
## Autentikasi: JWT `Authorization: Bearer` (Backend)

1. **Verifikasi Ketat & TTL Pendek:**
   - Parse header `Authorization: Bearer <token>` dengan validasi ketat terhadap signature, algoritma (whitelist eksplisit, tolak `none`), `exp`, `nbf`, `iss`, dan `aud`.
   - Jaga masa berlaku Access Token tetap pendek (5–15 menit) dan dukung mekanisme refresh token ter-hash di database dengan pencabutan saat logout atau reset password.
   - **Dilarang** menerima token JWT melalui query string URL (`?token=...`) karena mudah bocor ke access log proxy dan riwayat browser.
   - Redaksi header `Authorization` pada seluruh structured log server.

<!-- checklist -->
- [ ] Verifikasi JWT memeriksa whitelist algoritma, signature, `exp`, `iss`, dan `aud` dengan TTL pendek
- [ ] Token tidak pernah diterima via query string URL dan header `Authorization` selalu direduksi dari log server
- [ ] Logout/reset password mencabut refresh token yang tersimpan sebagai hash di database
