---
id: git/_core
domain: git
group: _core
title: Git & CI/CD Core
description: Standar inti Git (monorepo, Conventional Commits bottom-up, GitHub Actions path-based, SemVer + CHANGELOG + anti :latest, gating coding agent)
order: 10
---

## Prinsip Inti Repositori, Commit, CI/CD & Gating

Aturan Git dan otomatisasi berikut berlaku di seluruh repositori proyek:

1. **Struktur Monorepo Terpadu:**
   ```text
   project-root/
   ├── frontend/        # aplikasi frontend (atau apps/ & packages/ jika multi-app)
   ├── backend/         # layanan backend
   ├── db/              # migrasi, query, seed database
   ├── contracts/       # spesifikasi kontrak API (jika Contract-First)
   ├── ops/             # docker-compose, reverse proxy, skrip backup/deploy, .env.example
   ├── docs/            # PRD, spec, ADR, dan docs/guide/*_GUIDE.md
   └── AGENTS.md        # pintu masuk coding agent + Override Khusus Proyek
   ```
   Seluruh lapisan berada di satu repositori induk agar perubahan lintas domain dapat diaudit dan direview dalam sinkronisasi yang utuh.
2. **Format Commit (Conventional Commits) & Granularitas Bottom-Up:**
   - Format pesan wajib:
     ```text
     <type>(<scope>): <deskripsi singkat present tense tanpa titik>
     ```
   - `type` resmi: `feat`, `fix`, `refactor`, `style`, `docs`, `chore`, `test`, `contract`.
   - **Bottom-Up & Atomik:** bangun dan commit secara bertahap dari fondasi ke atas tanpa mencampur unit atau modul berbeda dalam satu commit:
     - Database: migrasi -> seed/fixture -> test hak akses/query.
     - Backend: kontrak -> query/repository -> service -> handler -> test.
     - Frontend: `atoms` -> `molecules` -> `organisms` -> `templates` -> route/page wiring -> test.
3. **CI/CD GitHub Actions Berbasis Path (`paths:`):**
   - Setiap domain memiliki workflow atau job terpisah dengan filter `paths:` (mis. `frontend/**`, `backend/**`, `db/**`, `contracts/**`) agar perubahan satu area tidak membangun ulang area yang tidak terdampak.
   - Setiap perubahan kontrak (`contracts/**`) wajib memicu verifikasi sinkronisasi di sisi server maupun klien.
   - Pasang pemindaian rahasia (*secret scanning*) dan validasi linting/typecheck/test di setiap Pull Request.
4. **SemVer, `CHANGELOG.md`, & Anti `:latest`:**
   - Rilis produksi mengikuti Semantic Versioning (`MAJOR.MINOR.PATCH`) dan mencatat ringkasan dampak pengguna di `CHANGELOG.md` (format *Keep a Changelog*: Added, Changed, Fixed, Security).
   - Image container produksi wajib menautkan tag versi eksplisit (`{registry}/{service}:{semver}`), **dilarang keras** menggunakan tag `:latest` di produksi.
5. **Aturan Gating Coding Agent:**
   - **Boleh dilakukan otomatis:** `git init`, membuat feature branch pendek, commit lokal atomik bottom-up, memperbarui `.gitignore`, menjalankan test/lint lokal.
   - **Wajib izin eksplisit user terlebih dahulu:** membuat repositori GitHub baru (`gh repo create`), push pertama ke remote baru atau `force push`, merge PR besar/breaking ke branch terlindungi, membuat git tag rilis produksi, menjalankan deploy produksi manual, mengubah GitHub/server secrets, atau menjalankan perintah destruktif terhadap database staging/produksi.

<!-- checklist -->
- [ ] Struktur direktori mengikuti tata letak monorepo (`frontend/`, `backend/`, `db/`, `ops/`, `docs/`)
- [ ] Pesan commit mengikuti Conventional Commits dan dipecah secara bottom-up tanpa mencampur unit atau modul berbeda
- [ ] Workflow GitHub Actions memakai filter `paths:` sesuai stack aktif dan mencegah rahasia ter-commit
- [ ] Rilis memakai SemVer + `CHANGELOG.md` serta tidak menggunakan tag Docker `:latest` di produksi
- [ ] Tidak ada pembuatan repo baru, push pertama/force push, pembuatan tag rilis, deploy produksi manual, atau perubahan secrets tanpa izin eksplisit user
