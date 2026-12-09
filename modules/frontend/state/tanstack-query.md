---
id: frontend/state/tanstack-query
domain: frontend
group: state
title: TanStack Query (Server State Klien)
description: Pengelolaan server state asinkron di klien memakai TanStack Query dengan query key factory terpusat dan invalidasi mutasi rapi
order: 46
requires:
  - fe:react
---

## State & Fetching Klien: TanStack Query

1. **Query Key Factory Terpusat:**
   - Definisikan kunci query secara terstruktur per domain di `src/lib/api/{domain}.keys.ts` (contoh: `ordersKeys.list(filters)`, `ordersKeys.detail(id)`). **Dilarang** menebar string array query key manual secara acak di banyak komponen.
2. **Pemisahan Server State vs UI State:**
   - Semua data yang berasal dari API (daftar berpaginasi, filter dinamis, polling status, mutasi interaktif) dikelola oleh `useQuery`/`useMutation`, **bukan** disalin manual ke `useState` atau store global.
   - Konfigurasikan `staleTime` yang masuk akal, nonaktifkan retry otomatis untuk error `4xx` (validasi/401/403/404), dan selalu tangani 3 state (`isPending`, `isError`, data kosong) di komponen pemanggil.
   - Setelah `useMutation` berhasil, panggil `queryClient.invalidateQueries({ queryKey: ... })` secara terarah (hindari `invalidateQueries()` tanpa filter yang memuat ulang seluruh aplikasi).
   - Saat logout atau ganti akun, panggil `queryClient.clear()` agar cache akun lama tidak pernah terlihat oleh sesi baru.

<!-- checklist -->
- [ ] Query key terpusat lewat factory per domain tanpa duplikasi array string manual
- [ ] Server state dikelola oleh TanStack Query (tidak disalin ke `useState` + `useEffect`), error 4xx tidak di-retry sia-sia, dan `queryClient.clear()` dipanggil saat logout
- [ ] Mutasi meng-invalidate query key secara terarah dan komponen menangani `isPending`, `isError`, serta kondisi kosong
