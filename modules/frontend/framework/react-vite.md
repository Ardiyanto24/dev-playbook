---
id: frontend/framework/react-vite
domain: frontend
group: framework
title: React + Vite (SPA)
description: Single-Page Application React + TypeScript berbasis Vite dengan code-splitting rute dan pemisahan env klien
order: 21
provides:
  - fe:react
conflicts:
  - frontend/framework/nextjs
  - frontend/framework/native-web
---

## Framework Frontend: React + Vite (SPA)

1. **Struktur Routing & Code Splitting:**
   ```text
   src/
   ├── pages/ (atau routes/)       # 1 file route tipis per halaman -> merender 1 <{RouteName}Template />
   ├── components/                 # Atomic Design (atoms, molecules, organisms, templates)
   ├── hooks/
   ├── lib/api/                    # Klien HTTP & pembungkus endpoint
   ├── types/
   └── main.tsx / App.tsx
   ```
   - Gunakan lazy loading (`React.lazy` + `Suspense`) untuk halaman berat (dashboard, chart, editor) agar initial bundle tetap ringan.
   - Setiap rute terproteksi dibungkus komponen `ProtectedRoute` yang menunggu status autentikasi selesai dimuat sebelum merender atau mengarahkan ke halaman login (validasi parameter `next` hanya path internal).
   - Tetapkan `<ErrorBoundary>` global dan fallback route `*` (404) agar kegagalan runtime tidak meninggalkan layar putih kosong.
2. **Keamanan Environment & Konfigurasi Vite:**
   - Semua variabel dengan prefiks `VITE_` disuntikkan ke bundle JavaScript publik dan terlihat oleh siapa saja di browser. **Dilarang keras** menaruh API secret, signing key, atau kredensial privat pada `VITE_*`.
   - Validasi variabel `VITE_*` wajib saat startup aplikasi (mis. lewat Zod) agar kesalahan konfigurasi deploy langsung terlihat.

<!-- checklist -->
- [ ] Setiap file halaman/route tipis hanya merender satu Template dan halaman berat memakai lazy code-splitting
- [ ] Rute terproteksi memiliki guard sesi yang aman dan aplikasi memiliki `ErrorBoundary` serta halaman 404
- [ ] Tidak ada rahasia/kredensial privat di variabel `VITE_*` dan seluruh env publik divalidasi saat startup
