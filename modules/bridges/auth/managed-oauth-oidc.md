---
id: bridges/auth/managed-oauth-oidc
domain: bridge
group: auth
title: Managed Auth / OAuth / OIDC
description: Autentikasi terkelola melalui penyedia identitas (Supabase Auth, Clerk, Auth0, Google OIDC) dengan verifikasi klaim server-side
order: 63
conflicts:
  - bridges/auth/db-session-cookie
  - bridges/auth/jwt-cookie
  - bridges/auth/jwt-bearer
---

<!-- target: frontend -->
## Autentikasi: Managed Auth / OAuth / OIDC (Frontend)

1. **Alur PKCE & Callback Aman:**
   - Gunakan **Authorization Code Flow + PKCE** (bawaan SDK resmi seperti `@supabase/ssr` atau penyedia OIDC modern); dilarang menggunakan Implicit Flow (`#access_token=` di hash URL).
   - Pada halaman/route callback (`/auth/callback`), tukar `code` menjadi sesi di sisi server (Route Handler) lalu redirect hanya ke path internal yang telah divalidasi (tolak redirect eksternal).
   - Gunakan metode verifikasi server (`getUser()` / verifikasi sesi ke server auth) untuk keputusan proteksi rute SSR, **jangan** hanya mempercayai payload cookie klien yang belum diverifikasi (`getSession()` di server rawan klaim basi/dipalsukan).

<!-- checklist -->
- [ ] Alur OAuth/OIDC menggunakan Authorization Code + PKCE dengan pertukaran kode di callback server-side
- [ ] Penjaga rute terproteksi di server memverifikasi identitas pengguna ke penyedia auth (bukan hanya membaca klaim lokal tanpa verifikasi)
- [ ] Parameter redirect pasca-login dibatasi ketat hanya ke path internal

<!-- target: backend -->
## Autentikasi: Verifikasi Token Managed Auth / OIDC (Backend)

1. **Validasi JWKS & Klaim:**
   - Verifikasi JWT dari penyedia identitas memakai kunci publik **JWKS** (dengan caching dan dukungan rotasi `kid`), serta cek `iss`, `aud`, dan `exp` secara ketat.
   - Jangan bergantung hanya pada email untuk pemetaan akun internal; gunakan pasangan `(provider, sub)` yang stabil dan unik.
   - Terapkan otorisasi peran/kepemilikan di lapisan service/DB lokal berdasarkan peran yang tersimpan di database (atau custom claims tertandatangani server), bukan atribut profil yang bisa diubah bebas oleh user.

<!-- checklist -->
- [ ] Verifikasi token memakai JWKS dengan pengecekan `iss`, `aud`, `exp`, dan mendukung rotasi key ID (`kid`)
- [ ] Pemetaan pengguna internal menggunakan `sub` stabil (bukan email mentah) dan otorisasi peran ditegakkan server-side
