---
id: bridges/access/bff
domain: bridge
group: access
title: BFF (Backend-for-Frontend)
description: Browser hanya berbicara ke server frontend (Next.js RSC/Route Handlers) yang meneruskan ke API backend di jaringan privat tanpa CORS
order: 51
requires:
  - fe:bff-capable
conflicts:
  - bridges/access/direct-api
  - bridges/access/reverse-proxy
  - bridges/access/baas-direct
---

<!-- target: frontend -->
## Jalur Akses Backend: Pola BFF (Backend-for-Frontend)

Browser **tidak pernah** memanggil layanan API backend secara langsung; seluruh komunikasi melewati server Next.js (RSC, Server Actions, atau `src/app/api/**` Route Handlers):

```text
Browser --(cookie HttpOnly)--> Next.js Server (BFF) --(jaringan privat + service cred)--> Backend API
```

1. **Larangan Eksposur URL Privat:**
   - **Dilarang** membuat variabel `NEXT_PUBLIC_API_URL` menuju backend privat. Gunakan hanya variabel server-side `API_URL` yang dibaca di sisi server (`RSC` / Route Handlers).
2. **BFF Tipis Tanpa Logika Bisnis:**
   - Route Handler BFF tidak menyimpan aturan bisnis dan tidak memvalidasi sesi secara mandiri; cukup baca cookie sesi, teruskan sebagai `Authorization: Bearer <token>` (atau sesuai kontrak sesi) ke backend bersama kredensial layanan BFF, `X-Forwarded-For`, `User-Agent`, dan `X-Request-ID`.
3. **Proteksi CSRF Wajib pada Mutasi:**
   - Setiap Route Handler mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) wajib memverifikasi header `Origin` (atau `Referer` sebagai fallback) cocok persis dengan origin host aplikasi agar aman meski dalam skenario subdomain *same-site*.

<!-- checklist -->
- [ ] Tidak ada `NEXT_PUBLIC_API_URL` menuju API backend privat; semua panggilan server memakai `API_URL` server-only
- [ ] Route Handler BFF tetap tipis (tanpa logika bisnis) dan meneruskan `X-Forwarded-For`, `User-Agent`, serta `X-Request-ID`
- [ ] Semua Route Handler mutasi BFF memverifikasi kecocokan header `Origin`/`Referer` terhadap host aplikasi

<!-- target: backend -->
## Kepercayaan Request dari BFF di Backend

1. **Verifikasi Kredensial Layanan BFF:**
   - Backend berjalan di jaringan privat dan menolak (`401`/`403`) setiap request yang tidak membawa kredensial layanan BFF yang valid (mis. shared secret header ter-rotasi atau mTLS), kecuali endpoint healthcheck internal dan webhook publik yang memang disengaja.
2. **Trusted Proxy & Tanpa CORS:**
   - Konfigurasikan trusted proxy IP extractor hanya untuk subnet/IP server BFF agar `X-Forwarded-For` untuk rate limiting dan audit log tidak dapat dipalsukan.
   - **Nonaktifkan middleware CORS** di backend karena browser tidak pernah mengakses API secara langsung.

<!-- checklist -->
- [ ] Middleware backend memverifikasi kredensial layanan BFF dan menolak request langsung tanpa kredensial tersebut
- [ ] Middleware CORS tidak diaktifkan di API privat dan trusted proxy hanya mempercayai IP/subnet server BFF

<!-- target: ops -->
## Eksposur Jaringan BFF di Ops

1. **Isolasi API Privat:**
   - Reverse proxy hanya mengekspos layanan frontend/BFF ke internet publik (`80`/`443`). Container backend **tidak boleh** memiliki port publik (`ports:` kosong di `docker-compose.prod.yml`) kecuali jalur webhook eksternal tertentu yang di-whitelist ketat pada reverse proxy.
   - Simpan kredensial komunikasi BFF-ke-API (`BFF_SERVICE_SECRET`) sebagai secret server-only di kedua layanan dan pastikan ikut terdokumentasi di `.env.example`.

<!-- checklist -->
- [ ] API backend tetap berada di jaringan privat Docker tanpa port publik terbuka ke internet
- [ ] `BFF_SERVICE_SECRET` terpasang sebagai secret server-only di BFF dan backend serta terdaftar di `.env.example`
