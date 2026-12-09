---
id: bridges/auth/db-session-cookie
domain: bridge
group: auth
title: DB Session + HttpOnly Cookie
description: Sesi stateful di database (hash SHA-256) dikirim lewat cookie HttpOnly Secure SameSite dengan pencabutan instan
order: 60
conflicts:
  - bridges/auth/jwt-cookie
  - bridges/auth/jwt-bearer
  - bridges/auth/managed-oauth-oidc
---

<!-- target: frontend -->
## Autentikasi: DB Session + `HttpOnly` Cookie (Frontend)

1. **Zero Token di Storage Browser:**
   - **Garis merah keamanan:** dilarang keras menyimpan session ID atau token autentikasi di `localStorage`, `sessionStorage`, atau cookie non-`HttpOnly`.
   - Browser otomatis mengirim cookie sesi pada setiap request (`credentials: "include"` bila lintas-origin, atau bawaan pada same-origin/BFF).
   - Saat menerima `401 Unauthorized`, bersihkan state UI klien dan arahkan pengguna ke halaman login dengan parameter redirect internal yang tervalidasi.
2. **Proteksi CSRF pada Mutasi:**
   - Pastikan seluruh aksi ubah data memakai method mutasi (`POST`/`PUT`/`PATCH`/`DELETE`), tidak pernah lewat `GET`, dan bila melewati BFF/proxy same-origin sertakan pengecekan `Origin` atau token CSRF sesuai kontrak backend.

<!-- checklist -->
- [ ] Tidak ada session token atau kredensial yang disimpan di `localStorage`, `sessionStorage`, atau cookie terbaca JS
- [ ] Seluruh aksi mutasi memakai method non-GET dan penanganan `401` mengarahkan ke login dengan redirect path internal

<!-- target: backend -->
## Autentikasi: DB Session + `HttpOnly` Cookie (Backend)

1. **Generasi & Penyimpanan Aman:**
   - Hasilkan session token acak **minimal 256-bit** dari CSPRNG (`crypto/rand` di Go / `crypto.randomBytes(32)` di Node).
   - **Hanya hash SHA-256** dari token mentah yang disimpan di tabel `sessions` (bukan token mentah), sehingga kebocoran dump database tidak dapat langsung membajak sesi aktif.
2. **Atribut Cookie & Siklus Hidup:**
   - Set cookie dengan atribut wajib: `HttpOnly`, `Secure` (di produksi HTTPS), `SameSite=Lax`, `Path=/`, dan prefiks `__Host-` bila host-only.
   - Rotasi session ID setelah login, perubahan password, atau peningkatan hak akses (*session fixation protection*).
   - Logout dan pencabutan sesi admin langsung menghapus/menandai `revoked_at` baris sesi di database (dan menghapus entri cache sesi singkat bila ada) sehingga sesi mati seketika.
   - Verifikasi header `Origin`/`Referer` (atau token CSRF) pada seluruh request mutasi berbasis cookie.
   - Respons login, registrasi, dan lupa password wajib generik untuk mencegah *account enumeration*.

<!-- checklist -->
- [ ] Session token dibuat dari CSPRNG >= 256-bit dan hanya hash SHA-256-nya yang disimpan di database
- [ ] Cookie sesi memakai `HttpOnly`, `Secure` (prod), `SameSite=Lax`, rotasi saat login/ganti password, dan pencabutan instan saat logout
- [ ] Request mutasi berbasis cookie dilindungi pengecekan `Origin`/CSRF dan pesan error login bersifat generik
