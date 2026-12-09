---
id: frontend/state/rsc-server-fetch
domain: frontend
group: state
title: RSC Server Fetch (Next.js)
description: Pengambilan data awal di React Server Components dengan strategi cache eksplisit, Suspense streaming, dan invalidasi terarah
order: 45
requires:
  - frontend/framework/nextjs
---

## State & Pengambilan Data: RSC Server Fetch

1. **Fetch Awal di Server, Bukan `useEffect` di Klien:**
   - Seluruh data awal halaman (katalog, profil, detail entitas) diambil langsung pada Server Component (`page.tsx` atau helper `src/lib/api/*.server.ts`) lalu diteruskan sebagai props terstruktur ke Template.
   - Jangan menduplikasi fetch data awal ke `useEffect` di klien bila data sudah tersedia dari server.
2. **Disiplin Caching & Revalidation Eksplisit:**
   - Tetapkan kebijakan cache secara sadar: data privat/per-user **wajib** `cache: "no-store"` (atau `dynamic = "force-dynamic"`); data publik stabil memakai `next: { revalidate: <detik>, tags: [...] }` dengan `revalidateTag`/`revalidatePath` pasca-mutasi.
   - Bungkus bagian lambat yang independen dengan `<Suspense fallback={<Skeleton />}>` agar streaming SSR menampilkan kerangka halaman segera.
   - **Dilarang** meloloskan objek yang berisi secret server atau field privat mentah ke props Client Component karena seluruh props RSC diserialisasi ke payload HTML halaman.

<!-- checklist -->
- [ ] Data awal halaman diambil di Server Component (bukan `useEffect`), lalu diteruskan bersih ke Template
- [ ] Data privat memakai `cache: "no-store"` dan tidak ada data sensitif/secret server yang diserialisasi ke props Client Component
- [ ] Bagian lambat dibungkus `<Suspense>` dengan fallback loading yang jelas
