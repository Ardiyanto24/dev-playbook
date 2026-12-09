---
id: ops/secrets/env-vps
domain: ops
group: secrets
title: Secret Management Level 1 (Env VPS + GitHub Secrets)
description: Pengelolaan rahasia untuk server VPS memakai .env lokal, GitHub Environment Secrets, dan file .env.prod chmod 600 / Docker Secrets
order: 30
conflicts:
  - ops/secrets/secret-manager
---

## Manajemen Secret: Level 1 (VPS `.env.prod` + GitHub Environment Secrets)

1. **Pengembangan Lokal vs CI/CD vs VPS Produksi:**
   - **Lokal:** gunakan `.env` / `.env.local` (wajib tercantum di `.gitignore`), disalin dari `ops/.env.example` yang berisi nilai dummy aman dan komentar per variabel.
   - **CI/CD:** simpan seluruh kredensial deploy (SSH key, registry token, secret staging/prod) di **GitHub Environment Secrets** dengan pemisahan environment `staging` dan `production` (tambahkan *required reviewers* untuk `production` bila tim > 1 orang).
   - **VPS Produksi:** simpan file `.env.prod` di luar folder repo atau dengan izin file ketat **`chmod 600`** dimiliki user deploy (atau gunakan Docker Compose `secrets:` yang di-mount ke `/run/secrets/`).
2. **Rotasi & Pemisahan Kunci:**
   - Gunakan kredensial unik berbeda antara lokal, staging, dan produksi (jangan pernah memakai ulang password DB atau signing key lintas lingkungan).
   - Pisahkan `ENC_KEYS` (kunci enkripsi kolom sensitif) dari VPS database dan arsip backup database.
   - Dokumentasikan langkah rotasi secret kritis di `ops/` agar penggantian kunci saat kebocoran dapat dilakukan cepat tanpa downtime.

<!-- checklist -->
- [ ] `.env` dan `.env.prod` masuk `.gitignore` sementara seluruh nama variabel terdokumentasi di `ops/.env.example` dengan nilai dummy
- [ ] File `.env.prod` di VPS memiliki izin `chmod 600` (atau memakai Docker Secrets) dengan kredensial terpisah antara staging dan produksi
- [ ] Kredensial deploy disimpan di GitHub Environment Secrets terpisah per environment
