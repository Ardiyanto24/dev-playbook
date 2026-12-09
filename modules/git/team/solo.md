---
id: git/team/solo
domain: git
group: team
title: Tim Solo / Kecil (PR & Self-Review Ringan)
description: Alur review cepat tanpa CODEOWNERS kompleks, mengandalkan cek CI otomatis dan self-review checklist sebelum merge
order: 30
conflicts:
  - git/team/multi-role
---

## Skala Tim & Alur PR: Solo / Tim Kecil

1. **Self-Review Disiplin & CI Sebagai Penjaga Mutu:**
   - Tidak perlu file `CODEOWNERS` kompleks atau banyak approval manual, namun **tetap gunakan Pull Request** (atau self-review `git diff` menyeluruh sebelum merge) agar seluruh gerbang CI (`typecheck`, lint, test, build) selalu tereksekusi.
   - Setiap PR/commit ringkas wajib menjelaskan *mengapa* perubahan dilakukan, dampak migrasi/env (jika ada), dan hasil perintah verifikasi lokal.
   - Hindari menggabungkan refactor besar dengan penambahan fitur baru dalam PR yang sama agar rollback tetap mudah bila muncul regresi.

<!-- checklist -->
- [ ] Perubahan diperiksa lewat `git diff` dan lulus seluruh cek CI sebelum di-merge
- [ ] Deskripsi perubahan menyebut dampak migrasi/env (jika ada) tanpa mencampur refactor besar dengan fitur baru
