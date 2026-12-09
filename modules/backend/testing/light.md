---
id: backend/testing/light
domain: backend
group: testing
title: Testing Backend Ringan (MVP)
description: Unit test terfokus pada logika bisnis kritis dan validasi boundary untuk kecepatan iterasi MVP
order: 70
conflicts:
  - backend/testing/standard
  - backend/testing/strict
---

<!-- target: backend -->
## Strategi Pengujian Backend: Ringan (MVP)

Fokuskan waktu pengujian pada kode yang paling berisiko menyebabkan bug mahal atau kerusakan data:

1. **Cakupan Wajib:**
   - **Unit test di lapisan `service`** untuk seluruh aturan bisnis kritis (kalkulasi uang/kuota, transisi status, pemeriksaan kepemilikan/otorisasi, idempotensi, dan validasi edge case).
   - **Regression test** wajib ditulis setiap kali memperbaiki bug produksi sebelum perbaikan dianggap selesai.
   - Uji repository/helper dengan interface mock ringan atau DB in-memory/file temporer bila logika query non-trivial.
2. **Disiplin Test:**
   - Gunakan table-driven tests (Go) atau test cases terstruktur (Vitest/Jest di Node) yang deterministik (inject `clock`/waktu agar tes tidak pernah flaky).
   - Dilarang men-skip tes (`t.Skip` / `it.skip`) untuk memaksa build hijau.

<!-- checklist -->
- [ ] Logika bisnis kritis di lapisan service terlindungi unit test deterministik
- [ ] Setiap perbaikan bug disertai minimal 1 regression test yang gagal sebelum perbaikan dan lulus sesudahnya

<!-- target: git -->
## Gerbang CI Backend (Level Ringan)

Workflow `.github/workflows/backend.yml` (trigger `paths: ["backend/**"]`) wajib menjalankan:
- Pemeriksaan statis / typecheck (`go vet ./...` untuk Go, atau `pnpm typecheck` + lint untuk Node).
- Eksekusi unit test backend (`go test ./...` atau `pnpm test`) pada setiap Pull Request.

<!-- checklist -->
- [ ] CI backend menjalankan linter/typecheck dan unit test pada setiap PR yang menyentuh `backend/**`
