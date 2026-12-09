---
id: backend/testing/strict
domain: backend
group: testing
title: Testing Backend Ketat (Production Critical)
description: Unit test, integration testcontainers, uji konkurensi/race, uji negatif hak akses, dan smoke load test
order: 72
conflicts:
  - backend/testing/light
  - backend/testing/standard
---

<!-- target: backend -->
## Strategi Pengujian Backend: Ketat (Unit + Testcontainers + Konkurensi + Keamanan)

Diterapkan pada sistem produksi bernilai tinggi (transaksi finansial, multi-role ketat, atau trafik serentak tinggi):

1. **Unit Test Penuh & Deterministik:**
   - Wajib mencakup seluruh cabang logika bisnis, aritmetika uang/kuota, state machine transisi status, dan validasi boundary.
2. **Integration Test via `testcontainers`:**
   - Gunakan `testcontainers-go` (atau `testcontainers` di Node) dengan versi engine DB yang identik dengan produksi, menjalankan migrasi penuh dari nol sebelum suite berjalan.
   - Uji negatif **otorisasi & isolasi akses**: verifikasi bahwa peran/pengguna yang tidak berhak mendapat `403`/`404` dan tidak pernah menerima field terlarang di respons JSON.
3. **Uji Konkurensi, Idempotensi & Race Condition:**
   - Jalankan test Go dengan `-race` (`go test -race ./...`).
   - Tulis test konkurensi nyata (beberapa goroutine/request paralel bersamaan) untuk jalur rawan balapan: checkout/pembayaran dengan `Idempotency-Key`, penarikan saldo, pembaruan kuota/stok, dan submit berulang.
4. **Uji Keamanan & Beban Berkala:**
   - Jalankan pemindai kerentanan dependensi (`govulncheck ./...` di Go atau `pnpm audit` di Node).
   - Pertahankan skrip uji beban (mis. `k6`) pada jalur panas kritis sebelum rilis besar.

<!-- checklist -->
- [ ] Integration test berjalan di atas `testcontainers` dengan migrasi penuh dan mencakup uji negatif hak akses
- [ ] Jalur rawan race condition (idempotensi, saldo, kuota, submit) memiliki uji konkurensi paralel dan lulus `-race` (Go)
- [ ] Pemindai kerentanan dependensi (`govulncheck` / `pnpm audit`) dan linter ketat lulus tanpa error

<!-- target: git -->
## Gerbang CI Backend (Level Ketat)

Workflow `.github/workflows/backend.yml` (trigger `paths: ["backend/**", "db/**", "contracts/**"]`) wajib menjalankan:
- Linter ketat (`golangci-lint`, `go vet`, `govulncheck` untuk Go; ESLint + strict `tsc` + audit untuk Node).
- Unit test + race detector (`go test -race ./...`) dan integration test berbasis `testcontainers` / DB identik produksi.
- Pemeriksaan drift artefak tergenerate (OpenAPI codegen / `sqlc`) sehingga CI gagal bila ada diff yang belum di-commit.

<!-- checklist -->
- [ ] CI backend menjalankan linter ketat, race detector, integration test DB penuh, dan vulnerability scan
- [ ] CI menolak PR bila ada diff artefak tergenerate yang belum di-commit
