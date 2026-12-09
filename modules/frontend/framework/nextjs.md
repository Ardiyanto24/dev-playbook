---
id: frontend/framework/nextjs
domain: frontend
group: framework
title: Next.js (App Router)
description: Framework React SSR/RSC berbasis App Router dengan batas Server vs Client Islands, Route Groups, dan kesiapan BFF
order: 20
provides:
  - fe:react
  - fe:bff-capable
conflicts:
  - frontend/framework/react-vite
  - frontend/framework/native-web
---

## Framework Frontend: Next.js (App Router)

1. **RSC Default & Batas `'use client'` di Leaf:**
   - Semua komponen, layout, dan `page.tsx` di dalam `src/app/` adalah **React Server Components (RSC)** secara default.
   - Tambahkan `'use client'` **hanya** pada komponen leaf yang benar-benar membutuhkan interaktivitas browser (`useState`, `useEffect`, event handler, form interaktif, atau API browser). Jangan memasang `'use client'` di `layout.tsx` atau `Template` utama agar bundle JS klien tetap kecil.
2. **Arsitektur Routing (`src/app/`) & Route Groups:**
   ```text
   src/app/
   ├── api/                        # Route Handlers (BFF tipis bila aktif)
   ├── (public)/                   # Route group publik (layout sendiri)
   │   ├── layout.tsx
   │   ├── page.tsx                # Hanya fetch server + render <HomeTemplate />
   │   └── items/
   │       ├── page.tsx            # Render <ItemsTemplate />
   │       └── [slug]/page.tsx     # Render <ItemsDetailTemplate />
   ├── (app)/                      # Route group terproteksi (server-side session/role guard di layout.tsx)
   │   ├── layout.tsx
   │   └── dashboard/page.tsx      # Render <DashboardTemplate />
   ├── loading.tsx / error.tsx / not-found.tsx
   └── globals.css
   ```
   - Route dinamis (`[slug]`, `[id]`) tidak mendapat folder organism terpisah; organism tetap berada di `organisms/{route-name}/` dengan prefix file `*Detail*` (mis. `ItemsDetailHeader`) dan template bernama `{RouteName}DetailTemplate`.
   - Penjaga sesi/peran pada route group terproteksi wajib diperiksa di sisi server (`layout.tsx` / middleware), bukan sekadar menyembunyikan tombol di UI.
   - Validasi parameter redirect (`next`/`returnTo`) agar hanya menerima path internal relatif (tolak URL/host eksternal untuk mencegah *open redirect*).
3. **Batas `next.config.ts` & Keamanan Header:**
   - Konfigurasikan security headers dasar (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options` / `CSP frame-ancestors`) di `next.config.ts`.
   - Gunakan `next/image` dengan domain whitelist eksplisit (`remotePatterns`) serta `width`/`height` agar CLS terjaga.

<!-- checklist -->
- [ ] Seluruh `page.tsx` adalah Server Component yang hanya mengorkestrasi data lalu merender satu Template (tanpa JSX section langsung)
- [ ] Direktif `'use client'` hanya dipasang di leaf component yang membutuhkan interaktivitas browser
- [ ] Route dinamis memakai prefix `*Detail*` di folder organism induk dan template `{RouteName}DetailTemplate`
- [ ] Route terproteksi memverifikasi sesi di sisi server dan menolak redirect ke host eksternal
