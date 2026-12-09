---
id: ops/secrets/secret-manager
domain: ops
group: secrets
title: Secret Management Level 3 (Infisical / Doppler / Vault)
description: Manajemen rahasia terpusat kelas tim/multi-VPS memakai secret manager dengan injeksi runtime, audit log akses, dan rotasi berkala
order: 32
conflicts:
  - ops/secrets/env-vps
---

## Manajemen Secret: Level 3 (Centralized Secret Manager)

Direkomendasikan untuk tim > 3 orang, lingkungan multi-VPS/microservices, atau proyek dengan kebutuhan audit akses dan rotasi secret ketat:

1. **Injeksi Runtime Tanpa File `.env.prod` Statis:**
   - Gunakan secret manager terpusat (**Infisical**, **Doppler**, **HashiCorp Vault**, atau **AWS/GCP Secret Manager**) sebagai satu-satunya sumber kebenaran rahasia lintas lingkungan (`dev`, `staging`, `prod`).
   - Suntikkan secret ke proses aplikasi saat runtime menggunakan machine identity / service token berizin **read-only per environment & per service** (mis. via CLI wrapper `infisical run -- ...` / `doppler run -- ...` atau agent sidecar), sehingga tidak ada file `.env.prod` plaintext jangka panjang yang tertinggal di disk VPS.
2. **Least Privilege, Audit Log & Rotasi:**
   - Batasi akses secret produksi hanya pada mesin/CI dan engineer yang berwenang (pisahkan penuh akses `staging` vs `production`).
   - Aktifkan **audit log akses secret** pada penyedia secret manager dan lakukan rotasi berkala pada token mesin, kredensial DB, API key pihak ketiga, serta `ENC_KEYS`.
   - Tetap pelihara `ops/.env.example` (berisi daftar nama variabel + deskripsi + nilai dummy aman) di Git sebagai kontrak dokumentasi bagi developer dan validasi fail-fast aplikasi.

<!-- checklist -->
- [ ] Secret runtime disuntikkan dari secret manager memakai machine identity read-only per service/environment tanpa file `.env.prod` plaintext permanen di disk
- [ ] Akses `staging` dan `production` terpisah dengan audit log aktif serta jadwal rotasi berkala terdokumentasi
- [ ] Seluruh nama variabel baru tetap didaftarkan di `ops/.env.example` dengan nilai dummy aman
