---
id: ops/secrets/platform-managed
domain: ops
group: secrets
title: Secret Management Level 2 (Platform-Managed Env)
description: Pengelolaan secret melalui dashboard/CLI platform terkelola (Vercel Environment Variables / Cloudflare Wrangler Secrets)
order: 31
---

## Manajemen Secret: Level 2 (Platform-Managed Secrets)

1. **Pemisahan Scope Environment Platform:**
   - Konfigurasikan seluruh variabel lingkungan langsung di dashboard/CLI platform hosting (Vercel Env Vars / Cloudflare Workers Secrets) dengan pemisahan tegas antara **Development**, **Preview/Staging**, dan **Production**.
   - **Garis merah Preview Deployments:** jangan pernah menghubungkan Preview Deployment PR ke database produksi atau menanam secret produksi di scope Preview.
2. **Pemisahan Public vs Server-Only Secret:**
   - Variabel berprefiks publik (`NEXT_PUBLIC_*`, `VITE_*`) hanya boleh berisi URL/publishable key non-rahasia.
   - Secret server (seperti `SUPABASE_SERVICE_ROLE_KEY`, OAuth client secret, API token privat, webhook secret) **wajib** disimpan tanpa prefiks publik dan ditandai *sensitive/encrypted* di platform sehingga hanya terbaca pada runtime server/edge.
   - Setiap penambahan variabel di dashboard platform wajib disinkronkan ke `.env.example` di repositori pada PR yang sama.

<!-- checklist -->
- [ ] Variabel platform dipisah tegas antara scope Development, Preview/Staging, dan Production (Preview tidak menyentuh secret produksi)
- [ ] Secret server tidak memakai prefiks `NEXT_PUBLIC_`/`VITE_` dan seluruh variabel baru terdokumentasi di `.env.example`
