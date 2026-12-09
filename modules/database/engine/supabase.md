---
id: database/engine/supabase
domain: database
group: engine
title: Supabase (Managed PostgreSQL)
description: PostgreSQL terkelola berbasis Supabase dengan disiplin migrasi CLI, pemisahan staging/prod, dan aturan kunci anon vs service_role
order: 22
provides:
  - db:postgres-like
  - db:supabase
conflicts:
  - database/engine/postgres-vps
  - database/engine/sqlite-local
---

<!-- target: database -->
## Engine Database: Supabase (Managed PostgreSQL)

1. **Schema-as-Code via Supabase CLI:**
   - Seluruh perubahan tabel, indeks, fungsi, trigger, dan policy RLS **wajib** didefinisikan melalui file migrasi SQL (`supabase/migrations/` atau `db/migrations/`) di repositori Git.
   - **Dilarang keras** mengedit skema langsung melalui Table Editor di dashboard Supabase untuk lingkungan staging atau produksi.
2. **Integrasi dengan `auth.users` & Keamanan Skema Publik:**
   - Jika memakai Supabase Auth, buat tabel profil di skema `public` yang mereferensikan `auth.users(id)` via FK dengan `ON DELETE CASCADE` (atau anonimisasi terkendali) dan jangan menaruh data bisnis langsung di skema internal `auth`.
   - Setiap tabel yang terekspos ke Data API (`public`) wajib mengaktifkan Row Level Security (`ENABLE ROW LEVEL SECURITY`) beserta policy eksplisit.
   - Generate ulang tipe TypeScript (`supabase gen types typescript`) setiap kali skema berubah dan commit hasilnya agar frontend dan backend tetap type-safe.

<!-- checklist -->
- [ ] Seluruh perubahan skema, fungsi, dan RLS ditulis dalam file migrasi Git tanpa edit manual via dashboard produksi
- [ ] Semua tabel yang terekspos di skema `public` memiliki RLS aktif dan policy eksplisit
- [ ] Tipe database tergenerate (`gen types`) sinkron dengan migrasi terbaru

<!-- target: ops -->
## Operasional Supabase (Staging, Produksi, & Kredensial)

1. **Pemisahan Lingkungan Ketat:**
   - Pisahkan proyek Supabase **Staging** dan **Production** secara fisik (serta gunakan `supabase start` lokal untuk pengembangan).
   - Migrasi dijalankan otomatis lewat CI/CD (`supabase db push`) terhadap staging terlebih dahulu sebelum produksi.
2. **Keamanan Kunci & Backup:**
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (atau `publishable key`) aman di browser **hanya** karena setiap tabel dipagari RLS.
   - **`SUPABASE_SERVICE_ROLE_KEY`** (yang menembus RLS) **dilarang keras** menyentuh kode klien atau variabel `NEXT_PUBLIC_*`/`VITE_*`; hanya boleh dipakai di kode server/Edge Function tepercaya.
   - Aktifkan backup harian otomatis (dan PITR pada paket produksi kritis) serta dokumentasikan prosedur pemulihan di `ops/`.

<!-- checklist -->
- [ ] Lingkungan lokal, staging, dan produksi Supabase terpisah penuh dan migrasi didorong via CLI/CI
- [ ] `SUPABASE_SERVICE_ROLE_KEY` hanya berada di sisi server dan tidak pernah terpapar di bundle klien
- [ ] Backup otomatis proyek produksi Supabase aktif dan terverifikasi
