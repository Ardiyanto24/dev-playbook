---
id: bridges/protocol/rest-contract-first
domain: bridge
group: protocol
title: REST JSON (Contract-First OpenAPI)
description: Spesifikasi OpenAPI di contracts/ menjadi sumber kebenaran tunggal dengan codegen server/klien dan Contract-First PR di CI
order: 56
conflicts:
  - bridges/protocol/rest-code-first
  - bridges/protocol/graphql
  - bridges/protocol/trpc
  - bridges/protocol/grpc-connect
---

<!-- target: frontend -->
## Protokol API: REST Contract-First (OpenAPI) di Frontend

1. **Klien API Tergenerate Sebagai Sumber Tunggal:**
   - Seluruh tipe request, response, enum, dan client helper dihasilkan dari `contracts/openapi/**` (mis. via `openapi-typescript` / `openapi-fetch` atau `orval`) ke `src/lib/api/generated/` (atau paket klien bersama).
   - **Dilarang keras** mengedit file hasil generate secara manual atau menulis ulang tipe DTO API secara terpisah di luar kontrak.
   - Gunakan mock server dari spesifikasi OpenAPI (`prism` / MSW) agar pengembangan UI tidak terblokir menunggu implementasi backend selesai.

<!-- checklist -->
- [ ] Seluruh pemanggilan API memakai tipe/klien hasil generate dari `contracts/openapi/**` tanpa edit manual file generated
- [ ] Daftar nilai enum/status di UI sinkron persis dengan skema OpenAPI dan `contracts/errors.yaml`

<!-- target: backend -->
## Protokol API: REST Contract-First (OpenAPI) di Backend

1. **OpenAPI Sebagai Sumber Kebenaran:**
   - Simpan spesifikasi di `contracts/openapi/` dan katalog kode error stabil di `contracts/errors.yaml`.
   - Setiap operasi wajib mendefinisikan komponen skema bernama (`components/schemas`), contoh respons sukses & `application/problem+json`, serta metadata kesiapan (`x-status: draft | frozen | implemented`).
   - Generate tipe/server interface (mis. `oapi-codegen` di Go) dan implementasikan handler sesuai kontrak; **dilarang** mengubah shape JSON di kode backend tanpa memperbarui spesifikasi OpenAPI terlebih dahulu.
   - Operasi mutasi kritis wajib mendeklarasikan header `Idempotency-Key` di spesifikasi OpenAPI.

<!-- checklist -->
- [ ] Perubahan endpoint diawali dari `contracts/openapi/**` dan `contracts/errors.yaml` sebelum implementasi handler
- [ ] File hasil codegen backend ter-commit tanpa edit manual dan respons runtime cocok 100% dengan skema OpenAPI

<!-- target: git -->
## Alur Contract-First PR & Verifikasi CI

1. **Contract PR Terpisah Lebih Dulu:**
   - Perubahan kontrak (`contracts/openapi/**`, `contracts/errors.yaml`) diajukan dalam PR khusus `contract(<modul>): ...` dan direview lintas FE + BE sebelum implementasi penuh.
   - Klasifikasi perubahan: aditif (field opsional/endpoint baru) boleh langsung; breaking change sebelum rilis wajib label `breaking-contract` dan menyinkronkan klien+server; setelah rilis publik dilarang mematahkan `/v1` (buat `/v2` atau periode deprecate).
2. **Gerbang CI (`contracts.yml`):**
   - Workflow CI dengan trigger `paths: ["contracts/**"]` wajib memvalidasi spesifikasi OpenAPI (Spectral/Redocly) dan menjalankan ulang codegen klien & server untuk memastikan `git diff --exit-code` bersih (tidak ada kode tergenerate yang basi).

<!-- checklist -->
- [ ] Perubahan kontrak diajukan melalui Contract PR dan direview FE + BE sebelum implementasi
- [ ] CI memvalidasi OpenAPI lint dan menolak PR bila hasil codegen klien/server menyisakan diff yang belum di-commit
