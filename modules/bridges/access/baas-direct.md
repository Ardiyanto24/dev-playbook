---
id: bridges/access/baas-direct
domain: bridge
group: access
title: BaaS Direct SDK (Supabase)
description: Frontend mengakses database dan layanan BaaS langsung melalui SDK resmi dengan seluruh keamanan ditegakkan lewat RLS dan server/Edge Function untuk operasi privat
order: 53
requires:
  - db:supabase
  - database/isolation/rls
conflicts:
  - bridges/access/direct-api
  - bridges/access/bff
  - bridges/access/reverse-proxy
---

<!-- target: frontend -->
## Jalur Akses Data: BaaS Direct SDK (Supabase)

1. **Pemisahan Klien Browser vs Server:**
   - Pisahkan factory klien Supabase menjadi `src/lib/supabase/client.ts` (browser, hanya memakai `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`) dan `src/lib/supabase/server.ts` (RSC / Route Handler / Server Action dengan pengelolaan cookie SSR via `@supabase/ssr`).
   - **Garis merah keamanan:** jangan pernah mengimpor `SUPABASE_SERVICE_ROLE_KEY` di kode klien. Operasi istimewa (webhook pembayaran, mutasi lintas user, tugas admin berisiko) wajib dijalankan di Server Route Handler atau Supabase Edge Function dengan verifikasi peran eksplisit.
2. **Akses Data Terpusat & Type-Safe:**
   - Bungkus seluruh query Supabase di `src/lib/api/{domain}.ts` menggunakan tipe hasil `supabase gen types` dan sebutkan kolom `select("id, title, ...")` secara eksplisit (hindari `select("*")` pada tabel yang berpotensi menampung kolom sensitif).

<!-- checklist -->
- [ ] Klien browser dan klien server SSR dipisah di `src/lib/supabase/` dengan cookie handling yang aman
- [ ] Seluruh query memakai tipe database tergenerate dan kolom `select(...)` eksplisit tanpa `SUPABASE_SERVICE_ROLE_KEY` di klien
- [ ] Operasi istimewa/webhook berjalan di Route Handler server atau Edge Function, bukan dari SDK browser langsung

<!-- target: database -->
## Keamanan Database untuk BaaS Direct SDK

1. **Zero-Trust di Level Database (RLS Mutlak):**
   - Karena browser mengirim query langsung ke PostgREST/Data API menggunakan anon/authenticated JWT, **setiap tabel di skema `public` wajib mengaktifkan `ENABLE ROW LEVEL SECURITY` dan `FORCE ROW LEVEL SECURITY`**.
   - Validasi integritas bisnis (nilai uang, batas kuota, transisi status terlarang, kolom read-only seperti `role` atau `subscription_tier`) wajib ditegakkan dengan `CHECK` constraint, `REVOKE UPDATE (kolom)` / trigger, atau RPC `SECURITY DEFINER` teraudit agar klien tidak dapat memodifikasi kolom sensitif secara langsung.
   - Uji akses negatif (user A mencoba membaca/mengubah baris milik user B, serta role `anon` mencoba mengakses tabel privat) wajib lulus sebelum rilis.

<!-- checklist -->
- [ ] Setiap tabel pada skema terekspos Data API memiliki RLS aktif beserta policy untuk `SELECT`, `INSERT`, `UPDATE`, dan `DELETE`
- [ ] Kolom sensitif/read-only (seperti role, saldo, status verifikasi) tidak dapat dimodifikasi langsung oleh klien melalui Data API

<!-- target: ops -->
## Konfigurasi Ops untuk BaaS Direct SDK

1. **Sinkronisasi Origin & Env Platform:**
   - Daftarkan URL produksi dan preview/staging yang sah pada pengaturan Auth Redirect URLs dan CORS di proyek Supabase.
   - Pisahkan penuh kredensial proyek Supabase Staging dan Production di environment platform hosting.

<!-- checklist -->
- [ ] Redirect URLs dan kredensial Supabase Staging vs Production terpisah penuh di konfigurasi platform
