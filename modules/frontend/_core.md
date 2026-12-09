---
id: frontend/_core
domain: frontend
group: _core
title: Frontend Core
description: Standar inti frontend (pnpm, Atomic Design, folder-per-komponen, Search-Before-Create, 3 state wajib, mobile-first, a11y, keamanan render)
order: 10
---

## Prinsip Inti & Struktur Komponen Frontend

Seluruh kode frontend wajib mematuhi standar kualitas dan organisasi berikut:

1. **Package Manager Tunggal:**
   - Seluruh proyek JS/TS menggunakan **`pnpm`** sebagai package manager standar. Jangan mencampur lockfile `package-lock.json` atau `yarn.lock`.
2. **Arsitektur Komponen Atomic Design + Folder-per-Komponen:**
   ```text
   src/components/
   ├── atoms/
   │   └── {ComponentName}/
   │       └── {ComponentName}.tsx
   ├── molecules/
   │   ├── shared/                       # DEFAULT untuk semua molecule baru
   │   │   └── {ComponentName}/
   │   └── {route-name}/                 # HANYA jika terikat logika bisnis 1 halaman
   │       └── {ComponentName}/
   ├── organisms/
   │   ├── shared/{route-group}/         # komponen lintas halaman dalam 1 route group
   │   │   └── {ComponentName}/
   │   └── {route-name}/                 # nama folder identik dengan folder route
   │       └── {RouteName}{SectionName}/
   └── templates/
       └── {RouteName}Template/          # aturan wajib: 1 Route = 1 Template
           └── {RouteName}Template.tsx
   ```
   - **Atoms:** komponen tunggal terkecil, tidak boleh mengimpor komponen lain dari `src/components/`, hanya menerima data lewat props.
   - **Molecules:** gabungan beberapa atom. Kebijakan default: semua molecule baru ditaruh di `molecules/shared/`; gunakan `molecules/{route-name}/` hanya bila terikat ketat ke aturan satu halaman.
   - **Organisms:** mewakili satu section halaman atau blok UI kompleks di `organisms/{route-name}/{RouteName}{SectionName}/`.
   - **Templates (1 Route = 1 Template):** setiap halaman/route hanya mengorkestrasi data lalu merender satu komponen Template; dilarang menaruh markup section panjang langsung di file routing.
   - **Folder-per-komponen:** setiap komponen wajib berada di dalam folder sendiri bernama PascalCase identik dengan nama komponen.
3. **Search-Before-Create & Larangan Varian Duplikat:**
   - Sebelum membuat atom, molecule, atau organism baru, periksa komponen bersama yang sudah ada (`molecules/shared/`, `organisms/shared/`, atau paket UI internal).
   - Jika komponen serupa sudah ada dan hanya butuh variasi ringan, tambahkan props opsional yang bersih. **Dilarang keras** membuat file duplikat seperti `*V2`, `*New`, `*Copy`, atau `*Alt`.
   - Promosikan komponen ke `shared/` bila dipakai oleh 2 halaman atau lebih dengan struktur identik.
4. **Tiga State Halaman Wajib & Resiliensi UI:**
   - Setiap halaman atau section yang memuat data asinkron wajib menampilkan 3 state secara eksplisit: **`loading`** (skeleton/indicator), **`empty`** (pesan jelas + aksi lanjut jika relevan), dan **`error`** (pesan ramah + tombol coba lagi).
   - Jangan biarkan elemen interaktif mati (tombol/link tanpa aksi nyata).
5. **Mobile-First & Aksesibilitas Dasar:**
   - Tata letak dibangun **mobile-first** tanpa horizontal overflow di layar sempit, dengan target sentuh nyaman (minimal 44x44px untuk aksi utama).
   - Gunakan elemen semantik HTML (`<button>` untuk aksi, `<a href>` untuk navigasi, `<label>` untuk input, hierarki heading berurutan).
   - Pastikan seluruh kontrol interaktif dapat diakses via keyboard (`Tab`, `Enter`, `Escape`) dengan indikator fokus yang jelas dan kontras warna memenuhi WCAG AA.
6. **Keamanan Render & Penanganan Galat:**
   - **Dilarang** menggunakan `dangerouslySetInnerHTML` atau menyuntikkan HTML mentah dari input pengguna/API tanpa sanitizer whitelist ketat.
   - **Dilarang** menampilkan pesan `detail` teknis, stack trace, atau raw error backend langsung ke antarmuka pengguna; petakan kode error stabil ke teks ramah pengguna.

<!-- checklist -->
- [ ] Proyek memakai `pnpm` tanpa lockfile lain yang bercampur
- [ ] Komponen mengikuti Atomic Design (`atoms`, `molecules/shared`, `organisms/{route-name}`, `templates` 1 Route = 1 Template) dengan aturan folder-per-komponen
- [ ] Search-Before-Create dijalankan dan tidak ada komponen varian `*V2`, `*New`, atau `*Copy`
- [ ] Setiap halaman/section data memiliki state `loading`, `empty`, dan `error` serta tata letak mobile-first + aksesibilitas keyboard/semantik dasar
- [ ] Tidak ada `dangerouslySetInnerHTML` mentah dan tidak ada pesan `detail` teknis backend yang ditampilkan langsung ke pengguna
