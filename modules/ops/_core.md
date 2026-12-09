---
id: ops/_core
domain: ops
group: _core
title: Infra & Ops Core
description: Standar inti operasional (struktur ops/, Docker hygiene, isolasi jaringan container, urutan deploy/rollback, aturan secret universal)
order: 10
---

## Prinsip Inti Infrastruktur, Docker & Keamanan Rahasia

Aturan operasional berikut wajib dipatuhi agar deployment konsisten, aman, dan mudah dipulihkan:

1. **Struktur Folder `ops/`:**
   ```text
   ops/
   ├── docker-compose.yml         # lingkungan pengembangan lokal
   ├── docker-compose.prod.yml    # definisi layanan produksi
   ├── proxy/                     # konfigurasi reverse proxy (jika memakai VPS proxy)
   ├── scripts/                   # skrip backup, restore, dan helper deploy
   └── .env.example               # daftar lengkap variabel lingkungan dengan nilai dummy
   ```
2. **Docker Hygiene Wajib:**
   - Gunakan **multi-stage build** dengan runtime image minimal dan jalankan proses sebagai **non-root user**.
   - Sediakan `.dockerignore` lengkap (kecualikan `.git`, `node_modules`, `.env*`, file build lokal, dan berkas sensitif).
   - **Pin versi image secara eksplisit** (contoh: `postgres:17-alpine`, `node:22-slim`, `{registry}/api:1.2.0`); **dilarang** memakai `:latest` di produksi.
   - Pasang `HEALTHCHECK` yang memanggil `/healthz` atau `/readyz`, pastikan aplikasi menangani `SIGTERM` dengan graceful shutdown, dan aktifkan log rotation Docker (`max-size`, `max-file`) agar disk server tidak penuh.
3. **Isolasi Jaringan Container:**
   - Layanan internal seperti PostgreSQL (`5432`), Redis/Valkey (`6379`), dan API privat **dilarang keras** di-bind ke `0.0.0.0` di server produksi.
   - Hanya reverse proxy (`80`/`443`) atau gateway publik yang disengaja yang boleh terbuka ke internet; komunikasi antar container berjalan di internal Docker network.
4. **Urutan Deploy & Strategi Rollback:**
   - Urutan deploy produksi standar: **(1) backup singkat / verifikasi snapshot terbaru -> (2) jalankan migrasi DB sebagai langkah terpisah -> (3) rollout container aplikasi versi baru -> (4) verifikasi `/readyz` dan log startup**.
   - Migrasi database harus *backward-compatible* dengan kode versi sebelumnya agar rollback cukup dilakukan dengan mengembalikan tag image Docker versi sebelumnya secara instan.
5. **Aturan Secret Universal:**
   - Pisahkan konfigurasi menjadi 3 kategori tegas: **Public Config** (aman di browser), **Server Config** (non-rahasia di server), dan **Secret** (kredensial DB, signing key, API secret, `ENC_KEYS`).
   - **Dilarang** menanam secret pada `Dockerfile` (`ARG`/`ENV`), **dilarang** menaruh secret pada variabel berawalan `NEXT_PUBLIC_` atau `VITE_`, dan **dilarang** men-commit file `.env` berisi nilai asli.
   - Kunci enkripsi kolom sensitif (`ENC_KEYS`) wajib disimpan terpisah dari server database dan tidak pernah masuk ke dalam arsip backup database.
   - Startup aplikasi harus fail-fast bila secret wajib kosong, tanpa mencetak nilai secret ke stdout/log.

<!-- checklist -->
- [ ] Folder `ops/` menyediakan compose lokal/produksi, `.env.example`, dan skrip operasional terkait
- [ ] Semua Dockerfile produksi memakai multi-stage build, non-root user, `.dockerignore`, pin versi tanpa `:latest`, `HEALTHCHECK`, dan log rotation
- [ ] Port database, cache, dan API privat tidak ter-bind ke `0.0.0.0` pada konfigurasi produksi
- [ ] Urutan deploy menjalankan backup/cek snapshot -> migrasi DB terpisah -> rollout container -> cek `/readyz`, dengan jalur rollback via tag versi sebelumnya
- [ ] Tidak ada secret di `Dockerfile`, variabel `NEXT_PUBLIC_`/`VITE_`, repository Git, atau log startup; `ENC_KEYS` terpisah dari backup DB
