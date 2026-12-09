---
id: database/isolation/rls
domain: database
group: isolation
title: Row Level Security (RLS)
description: Isolasi akses per baris di level PostgreSQL dengan ENABLE/FORCE ROW LEVEL SECURITY, policy eksplisit, dan konteks klaim/sesi
order: 42
requires:
  - db:postgres-like
conflicts:
  - database/isolation/single-role
  - database/isolation/multi-role
---

## Isolasi Akses Database: Row Level Security (RLS)

1. **Aktivasi & Policy Wajib:**
   - Setiap tabel berisi data pengguna/tenant wajib mengaktifkan **`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`** dan **`ALTER TABLE ... FORCE ROW LEVEL SECURITY;`** (agar pemilik tabel pun tidak melewati policy secara tidak sengaja bila dipakai runtime).
   - Tanpa policy yang cocok, PostgreSQL menolak akses secara default (*deny-by-default*). Tulis policy terpisah dan eksplisit untuk setiap operasi (`FOR SELECT`, `FOR INSERT WITH CHECK (...)`, `FOR UPDATE USING (...) WITH CHECK (...)`, `FOR DELETE USING (...)`).
2. **Konteks Sesi / Klaim Autentikasi:**
   - Gunakan `auth.uid()` / `auth.jwt()` (pada Supabase) atau `current_setting('app.user_id', true)::uuid` + `current_setting('app.tenant_id', true)::uuid` yang diset via `SET LOCAL` di awal transaksi.
   - Jika variabel konteks kosong/tidak diset, policy **wajib** mengevaluasi ke `false` (mengembalikan 0 baris), tidak pernah terbuka lebar.
3. **Performa Indeks & Uji Negatif Policy:**
   - Kolom yang dipakai dalam ekspresi `USING (...)` (mis. `user_id`, `tenant_id`) **wajib terindeks** agar evaluasi RLS tidak memicu sequential scan.
   - Bungkus fungsi pembantu berat di dalam subselect `(SELECT auth.uid())` agar PostgreSQL mengeksekusinya sekali per statement (initPlan), bukan per baris.
   - Uji policy dengan minimal 2 pengguna berbeda + role anonim untuk memastikan isolasi baca dan tulis berjalan tanpa celah.

<!-- checklist -->
- [ ] Semua tabel privat mengaktifkan `ENABLE ROW LEVEL SECURITY` dan `FORCE ROW LEVEL SECURITY` dengan policy eksplisit per operasi CRUD
- [ ] Kolom yang digunakan di klausa `USING`/`WITH CHECK` terindeks dan policy mengembalikan 0 baris bila konteks user/tenant kosong
- [ ] Policy RLS terverifikasi lewat uji negatif lintas-pengguna dan pengguna anonim
