---
id: git/branching/trunk-main
domain: git
group: branching
title: Trunk-Based Development (main + feature branch pendek)
description: Satu branch utama main yang selalu siap deploy dengan feature branch berumur pendek (jam sampai 1-2 hari)
order: 21
conflicts:
  - git/branching/main-staging
---

## Strategi Branching: Trunk-Based (`main`)

```text
main (selalu deployable & hijau di CI)
  ▲
  └── feat/<ringkas> | fix/<ringkas> | chore/<ringkas> (umur 1-2 hari, squash merge)
```

1. **Aturan Branch Pendek:**
   - **`main`** adalah satu-satunya branch persisten dan **harus selalu hijau serta siap deploy**. Tidak ada branch jangka panjang seperti `develop` atau `release/*`.
   - Buat branch pendek per tugas (`feat/<scope>-<ringkas>`, `fix/<scope>-<ringkas>`, `chore/<ringkas>`) dari `main` terbaru, jaga ukuran PR kecil (< ~400 baris perubahan nyata), dan gabungkan lewat squash merge setelah seluruh cek CI lulus.
   - Fitur besar yang belum siap tampil ke pengguna disembunyikan di balik feature flag konfigurasi, bukan disimpan pada branch terpisah berminggu-minggu.

<!-- checklist -->
- [ ] Seluruh pekerjaan dikerjakan di feature branch pendek dari `main` terbaru tanpa branch jangka panjang tambahan
- [ ] Branch `main` selalu lolos seluruh cek CI dan fitur belum selesai diproteksi feature flag bila sudah di-merge
