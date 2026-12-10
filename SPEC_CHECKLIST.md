<!-- dev-playbook-spec-checklist | catalog v1.2.0 -->
<!-- Dihasilkan otomatis dari katalog dev-playbook (114 modul, 108 opsi pilihan, 4 preset). -->

# Checklist Diskusi Spesifikasi Proyek (`dev-playbook`)

Dokumen ini adalah **panduan wawancara dan ceklist diskusi awal (Tahap 1)** untuk AI coding agent dan pemilik proyek sebelum menulis kode atau menarik aturan teknis final dari `dev-playbook`.

---

## Instruksi untuk AI Coding Agent

Ikuti protokol berikut saat memandu user menyusun dokumen spesifikasi proyek:

1. **Diskusi bertahap, bukan membanjiri pertanyaan:** bahas satu domain atau satu kelompok keputusan per giliran. Tawarkan opsi konkret dari daftar di bawah beserta trade-off singkatnya.
2. **Tandai status setiap keputusan** di dokumen spec yang Anda tulis:
   - **`[Putusan]`**: sudah disepakati dan dikunci.
   - **`[Usulan]`**: arah default sementara yang masih bisa diubah.
   - **`[Terbuka]`**: butuh data tambahan atau keputusan lanjutan sebelum eksekusi.
3. **Hormati kompatibilitas antar-opsi:** perhatikan keterangan *(Syarat: ...)* pada setiap opsi agar keputusan di Backend, Frontend, Database, Bridges, dan Ops tidak saling bertabrakan.
4. **Output Tahap 1:** susun dokumen spec proyek sesuai skalanya (mis. satu file `docs/PRD.md` / `docs/SPEC.md` untuk proyek kecil, atau terpisah `docs/shared-contract.md`, `docs/backend-spec.md`, `docs/frontend-spec.md`, `docs/database-spec.md`, `docs/ops-spec.md` untuk proyek menengah/besar).
5. **Jembatan ke Tahap 2 (Tarik Aturan `dev-playbook`):** setelah seluruh poin kritis berstatus `[Putusan]`, petakan seluruh ID modul terpilih ke `PLAYBOOK_FORM.md`, jalankan pratinjau validasi, lalu kompilasi panduan teknis proyek (lihat Bagian 7 di bawah).

---

## 0. Konteks Produk, Ruang Lingkup & Preset Awal

### A. Definisi Produk & Batasan Bisnis
- [ ] **Tujuan & Masalah Utama:** apa masalah yang diselesaikan, siapa pengguna utamanya, dan metrik keberhasilan MVP?
- [ ] **Ruang Lingkup MVP vs Fase Lanjut:** fitur mana yang wajib masuk rilis pertama, dan mana yang eksplisit ditunda?
- [ ] **Daftar Aktor / Role Bisnis:** siapa saja peran pengguna (mis. publik, user/member, staff, admin) dan apa batas akses masing-masing?
- [ ] **Garis Merah Bisnis (Red Lines):** aturan keras yang tidak boleh dilanggar di seluruh lapisan (mis. kebocoran data sensitif antar-role, konsistensi finansial/transaksi, privasi data).
- [ ] **Daftar Modul Domain Proyek:** pecah sistem menjadi modul bisnis yang jelas (mis. `auth`, `catalog`, `billing`, `orders`, `reporting`).
- [ ] **Integrasi Pihak Ketiga:** payment gateway, OAuth provider, layanan email/SMS/push, object storage (S3/R2/GCS), atau API eksternal apa saja yang dipakai?
- [ ] **Domain Panduan Aktif:** tentukan domain mana saja yang dipakai proyek ini:
  - `frontend` (**Frontend** -> `FRONTEND_GUIDE.md`): Framework UI, topologi aplikasi, styling, state management, testing, deploy, dan add-ons.
  - `backend` (**Backend** -> `BACKEND_GUIDE.md`): Bahasa, framework HTTP, topologi layanan, pola kode, testing, dan monitoring.
  - `database` (**Database** -> `DATABASE_GUIDE.md`): Engine DB, lapisan akses data, isolasi hak akses, migrasi, cache/queue, dan add-ons.
  - `git` (**Git & CI/CD** -> `GIT_GUIDE.md`): Strategi branching, alur PR tim, dan strategi versioning tag rilis.
  - `ops` (**Infra & Ops** -> `OPS_GUIDE.md`): Reverse proxy VPS dan manajemen secret lintas environment.

### B. Cek Cepat Preset Siap Pakai (Opsional)
Jika profil proyek cocok dengan salah satu preset berikut, gunakan sebagai titik awal diskusi lalu sesuaikan per bagian:

| Preset ID | Domain Aktif | Ringkasan Stack |
|---|---|---|
| `go-nextjs-pg-monolith` | frontend, backend, database, git, ops | Stack produksi ketat dengan Go Echo, Modular Monolith, Next.js BFF, OpenAPI Contract-First, DB Session Cookie, Postgres Multi-Role/Multi-Schema, sqlc, goose, River, dan Caddy |
| `go-vite-sqlite-lite` | frontend, backend, database, git, ops | Stack ringan untuk MVP/solo dengan Go Chi, Monolith Klasik, React+Vite Direct API, JWT Bearer, SQLite WAL, raw SQL, goose, dan Caddy di 1 VPS |
| `nestjs-nextjs-pg` | frontend, backend, database, git, ops | Stack fullstack TypeScript dengan NestJS Modular Monolith, Prisma, Next.js di balik Reverse Proxy Nginx (/api/*), JWT Cookie, camelCase, Redis/Valkey, dan Sentry |
| `nextjs-supabase-mvp` | frontend, database, git, ops | Stack MVP cepat 4 domain tanpa custom backend terpisah, memakai Next.js App Router, Supabase Direct SDK + RLS, Managed Auth, dan Vercel |

---

## 1. Checklist Diskusi `BACKEND`

*Lewati bagian ini jika domain `backend` tidak aktif (mis. proyek frontend-only atau BaaS murni tanpa custom API).*

### A. Keputusan Arsitektur & Stack (Opsi `dev-playbook`)
- [ ] **Bahasa & Framework Backend** *(Pilih 1)*: Ekosistem runtime dan HTTP framework utama.
  - `backend/framework/go-echo` (**Go + Echo**): HTTP layer tipis berbasis Go dan Echo dengan middleware terstruktur dan isolasi dari domain bisnis
  - `backend/framework/go-chi` (**Go + Chi**): Router HTTP ringan dan idiomatik berbasis net/http standar dengan go-chi/chi
  - `backend/framework/node-nestjs` (**Node.js + NestJS (TypeScript)**): Framework backend TypeScript terstruktur dengan modul DI NestJS, validasi DTO, dan exception filter terpusat
  - `backend/framework/go-nethttp` (**Go net/http (Standard Library 1.22+)**): HTTP layer murni tanpa framework eksternal memakai Go 1.22+ ServeMux routing (method + path parameter) dan middleware komposabel
  - `backend/framework/go-gin` (**Go + Gin**): HTTP layer performa tinggi berbasis Gin dengan mode produksi eksplisit, trusted proxies ketat, dan isolasi penuh dari service layer
- [ ] **Topologi Layanan** *(Pilih 1)*: Cara backend dipecah dan di-deploy.
  - `backend/topology/monolith-layered` (**Monolith Klasik (By-Layer)**): Struktur satu aplikasi backend yang dikelompokkan berdasarkan lapisan teknis (handler, service, repository) untuk proyek ringan/MVP
  - `backend/topology/modular-monolith` (**Modular Monolith**): Satu deployable backend (plus worker opsional) yang dipecah tegas per modul domain dengan batas enkapsulasi ketat
  - `backend/topology/microservices` (**Microservices**): Pemecahan backend menjadi beberapa layanan independen dengan batas data sendiri, kontrak antar-service eksplisit, dan distributed timeout/tracing
- [ ] **Pola Kode Internal** *(Pilih 1)*: Struktur lapisan dan arah ketergantungan di dalam kode.
  - `backend/pattern/three-layer` (**Controller/Handler - Service - Repository (3-Layer)**): Pola kode internal 3 lapis dengan pemisahan tegas transport HTTP, aturan bisnis/transaksi, dan akses data
  - `backend/pattern/clean-architecture` (**Clean Architecture (Domain / Usecase / Adapter)**): Pola arsitektur dengan dependency inversion ketat (domain inti bebas infrastruktur, port interface dimiliki lapisan dalam, adapter di lapisan luar)
- [ ] **Level Testing Backend** *(Pilih 1)*: Kedalaman pengujian otomatis yang wajib lulus.
  - `backend/testing/light` (**Testing Backend Ringan (MVP)**): Unit test terfokus pada logika bisnis kritis dan validasi boundary untuk kecepatan iterasi MVP
  - `backend/testing/standard` (**Testing Backend Standar**): Kombinasi unit test service dan integration test terhadap database sungguhan untuk keandalan harian
  - `backend/testing/strict` (**Testing Backend Ketat (Production Critical)**): Unit test, integration testcontainers, uji konkurensi/race, uji negatif hak akses, dan smoke load test
- [ ] **Monitoring Eksternal** *(Pilih 1)*: Pelacakan error dan metrik produksi.
  - `backend/monitoring/none` (**Monitoring Lokal (Structured Logs Only)**): Observabilitas ringan berbasis structured JSON logs dan healthcheck tanpa layanan eksternal berbayar
  - `backend/monitoring/sentry` (**Sentry (Error Tracking)**): Pelacakan error produksi dan stack trace terpusat memakai Sentry dengan scrub data sensitif
  - `backend/monitoring/metrics-stack` (**Metrics Stack (Prometheus + Sentry, opsional OpenTelemetry)**): Observabilitas produksi penuh dengan metrik Prometheus, pelacakan error Sentry, dan kesiapan tracing OpenTelemetry
- [ ] **Core** *(Pilih 1)*: Pilihan untuk grup backend/_core.
  - `backend/_core` (**Backend Core**): Standar inti backend (Docker packaging, konfigurasi fail-fast, logging JSON, healthcheck, keamanan boundary)

### B. Detail Spesifikasi Backend yang Wajib Didefinisikan
- [ ] **Batas Modul & Kepemilikan Data:** modul mana pemilik tabel/entitas apa, dan bagaimana komunikasi tulis antar-modul dilakukan (interface internal, event, atau API)?
- [ ] **Alur Autentikasi, Sesi & Otorisasi:** metode pendaftaran/login per role, masa berlaku sesi/token, kebutuhan 2FA/MFA, RBAC/permissions, serta kebijakan lupa password & rotasi sesi.
- [ ] **Transaksi & Konsistensi:** operasi mana yang wajib atomik dalam 1 transaksi DB, operasi mana yang butuh header `Idempotency-Key`, dan bagaimana penanganan race condition/konkurensi?
- [ ] **Background Jobs & Penjadwalan:** proses asinkron apa saja yang dibutuhkan (email, pemrosesan file, agregasi statistik, penyapu kedaluwarsa, rekonsiliasi) beserta kebijakan retry?
- [ ] **Integrasi Eksternal & Webhook:** bagaimana verifikasi signature webhook, penyimpanan event idempoten, verifikasi ulang status ke provider, dan fallback saat provider lambat/down?
- [ ] **Upload & Pemrosesan File:** jenis file yang diizinkan, batas ukuran, validasi ekstensi & magic bytes, alur Presigned URL ke object storage privat, serta sanitasi/re-encode bila perlu.
- [ ] **Aritmetika Sensitif & Audit Log:** apakah ada perhitungan uang/kuota (wajib integer/decimal anti-float, aturan pembulatan) dan aksi sensitif apa saja yang wajib tercatat di audit log?
- [ ] **Rate Limiting, Error Catalog & Env:** endpoint mana yang butuh rate limit (login, OTP, checkout, upload), daftar kode galat domain (`domain.alasan`), serta daftar konfigurasi environment backend.

---

## 2. Checklist Diskusi `KOMUNIKASI LINTAS-DOMAIN (BRIDGES)`

*Wajib dibahas bila proyek mengaktifkan minimal 2 domain inti (`frontend`, `backend`, `database`). Setiap pilihan di sini otomatis menyinkronkan aturan di kedua sisi.*

### A. Keputusan Kontrak & Komunikasi (Opsi `dev-playbook`)
- [ ] **Jalur Akses Jaringan (FE <-> BE)** *(Pilih 1)*: Bagaimana browser terhubung ke API atau database.
  - `bridges/access/direct-api` (**Direct API (+ CORS)**): Browser memanggil endpoint API backend secara langsung lintas-origin dengan kebijakan CORS ketat
  - `bridges/access/bff` (**BFF (Backend-for-Frontend)**): Browser hanya berbicara ke server frontend (Next.js RSC/Route Handlers) yang meneruskan ke API backend di jaringan privat tanpa CORS *(Syarat: Frontend Next.js (mendukung BFF))*
  - `bridges/access/reverse-proxy` (**Reverse Proxy Same-Origin (/api/*)**): Frontend dan backend disajikan di bawah satu domain origin melalui reverse proxy dengan prefix /api/* tanpa CORS lintas-origin
  - `bridges/access/baas-direct` (**BaaS Direct SDK (Supabase)**): Frontend mengakses database dan layanan BaaS langsung melalui SDK resmi dengan seluruh keamanan ditegakkan lewat RLS dan server/Edge Function untuk operasi privat *(Syarat: `db:supabase`, `database/isolation/rls`)*
- [ ] **Gaya & Protokol API** *(Pilih 1)*: Kontrak pertukaran data antara frontend dan backend.
  - `bridges/protocol/rest-code-first` (**REST JSON (Code-First)**): API REST JSON dengan implementasi kode sebagai sumber utama ditambah dokumentasi/validasi skema ringan
  - `bridges/protocol/rest-contract-first` (**REST JSON (Contract-First OpenAPI)**): Spesifikasi OpenAPI di contracts/ menjadi sumber kebenaran tunggal dengan codegen server/klien dan Contract-First PR di CI
  - `bridges/protocol/graphql` (**GraphQL (Schema + DataLoader + Codegen)**): API GraphQL bertipe ketat dengan DataLoader anti N+1, pembatasan kedalaman/kompleksitas query, dan codegen klien
  - `bridges/protocol/trpc` (**tRPC (End-to-End TypeScript RPC)**): Kontrak API end-to-end type-safe penuh di monorepo TypeScript tanpa codegen manual, khusus backend Node.js *(Syarat: Backend Node.js (NestJS))*
  - `bridges/protocol/grpc-connect` (**gRPC / ConnectRPC (Protobuf + Buf)**): Kontrak API berbasis Protobuf (.proto) yang dikelola Buf dengan ConnectRPC yang kompatibel langsung dengan browser dan gRPC standar
- [ ] **Pelengkap Realtime** *(Pilih 0 atau lebih)*: Mekanisme pembaruan data berkala atau dorongan server.
  - `bridges/realtime/none` (**Tanpa Realtime (Request-Response Standar)**): Komunikasi penuh request-response tanpa koneksi persisten SSE/WebSocket maupun polling otomatis
  - `bridges/realtime/polling` (**Polling Terkendali**): Pembaruan status periodik ringan dengan backoff, pause saat tab tidak aktif, dan dukungan ETag/conditional GET
  - `bridges/realtime/sse` (**SSE (Server-Sent Events)**): Streaming event satu arah server-ke-klien memakai SSE dengan Last-Event-ID, reconnect backoff, heartbeat, dan non-buffering proxy
  - `bridges/realtime/websocket` (**WebSocket (Bidirectional Realtime)**): Komunikasi dua arah berlatensi rendah memakai WebSocket dengan autentikasi handshake aman, ping/pong heartbeat, backpressure, dan konfigurasi proxy Upgrade
- [ ] **Transport Autentikasi & Sesi** *(Pilih 1)*: Cara token atau sesi dikirim dan diamankan.
  - `bridges/auth/db-session-cookie` (**DB Session + HttpOnly Cookie**): Sesi stateful di database (hash SHA-256) dikirim lewat cookie HttpOnly Secure SameSite dengan pencabutan instan
  - `bridges/auth/jwt-cookie` (**JWT (Access + Refresh) via HttpOnly Cookie**): Access token JWT berumur pendek dan refresh token terotasi dikirim melalui cookie HttpOnly dengan proteksi CSRF dan deteksi reuse
  - `bridges/auth/jwt-bearer` (**JWT via Header Authorization Bearer**): Autentikasi stateless berbasis Access JWT pada header Authorization Bearer untuk SPA Direct API atau klien non-browser
  - `bridges/auth/managed-oauth-oidc` (**Managed Auth / OAuth / OIDC**): Autentikasi terkelola melalui penyedia identitas (Supabase Auth, Clerk, Auth0, Google OIDC) dengan verifikasi klaim server-side
- [ ] **Konvensi Key JSON** *(Pilih 1)*: Penamaan field payload JSON lintas frontend dan backend.
  - `bridges/conventions/json-snake-case` (**Konvensi Key JSON snake_case**): Seluruh payload JSON request, response, dan query param menggunakan snake_case konsisten dengan kolom database
  - `bridges/conventions/json-camel-case` (**Konvensi Key JSON camelCase**): Seluruh payload JSON request dan response API menggunakan camelCase idiomatik TypeScript/JavaScript
- [ ] **Core** *(Pilih 1)*: Pilihan untuk grup bridge/_core.
  - `bridges/conventions/_core` (**Bridge Conventions Core**): Konvensi lintas-domain BE dan FE (Presigned URL upload, pagination Cursor/Offset, format error application/problem+json RFC 9457)

### B. Detail Kontrak Bersama yang Wajib Didefinisikan
- [ ] **Strategi Pagination:** endpoint mana memakai Cursor (`cursor`/`limit`) dan mana memakai Offset (`page`/`limit`), plus batas maksimum item per halaman?
- [ ] **Konvensi Tipe Payload:** format ID (UUID v7), format waktu (RFC 3339 UTC), format nominal uang, dan format standar error (`application/problem+json` atau setara).
- [ ] **Kepemilikan & Alur Perubahan Kontrak:** siapa yang mengubah skema OpenAPI/GraphQL/Protobuf, bagaimana versioning (`/v1` -> `/v2`), dan aturan perubahan breaking vs aditif?
- [ ] **Aturan Akses Aset Privat:** apakah gambar/dokumen/media memakai signed URL berumur pendek atau domain aset terpisah tanpa cookie?

---

## 3. Checklist Diskusi `FRONTEND`

*Lewati bagian ini jika domain `frontend` tidak aktif (mis. proyek backend API/service saja).*

### A. Keputusan Arsitektur & Stack (Opsi `dev-playbook`)
- [ ] **Framework Frontend** *(Pilih 1)*: Fondasi rendering dan routing antarmuka.
  - `frontend/framework/nextjs` (**Next.js (App Router)**): Framework React SSR/RSC berbasis App Router dengan batas Server vs Client Islands, Route Groups, dan kesiapan BFF
  - `frontend/framework/react-vite` (**React + Vite (SPA)**): Single-Page Application React + TypeScript berbasis Vite dengan code-splitting rute dan pemisahan env klien
  - `frontend/framework/native-web` (**Native HTML / CSS / JS (Vanilla Modular)**): Frontend tanpa framework React/JSX memakai ES Modules standar, Web Components opsional, dan struktur Atomic non-JSX
- [ ] **Topologi Aplikasi Frontend** *(Pilih 1)*: Jumlah aplikasi dan batas isolasi antar-paket.
  - `frontend/topology/single-app` (**Single App**): Satu aplikasi frontend terpadu di dalam folder frontend/ pada monorepo tanpa overhead multi-app workspace
  - `frontend/topology/multi-app-monorepo` (**Multi-App Monorepo (pnpm Workspace)**): Beberapa aplikasi frontend independen dalam satu pnpm workspace dengan batas paket bersama (packages/*) yang ketat dan terukur
  - `frontend/topology/mfe-isolated` (**Micro-Frontend Terisolasi Penuh (Zero Internal Shared Package)**): Beberapa aplikasi frontend otonom penuh tanpa shared package internal antar-app agar deployment dan upgrade framework 100% independen
  - `frontend/topology/mfe-shared` (**Micro-Frontend dengan Shared Package Terbatas**): Micro-frontend multi-host/multi-app dengan deployment independen dan paket bersama terbatas khusus UI primitif, kontrak API, dan auth helper
- [ ] **Styling & CSS** *(Pilih 0 atau lebih)*: Pendekatan styling komponen (dapat dikombinasikan).
  - `frontend/styling/css-modules` (**CSS Modules**): Styling scoped per komponen dengan pasangan .module.css di dalam folder komponen dan token CSS global terpusat
  - `frontend/styling/tailwind` (**Tailwind CSS (+ Primitif Radix / shadcn)**): Utility-first styling berbasis Tailwind CSS dengan design tokens semantik dan komponen aksesibel berbasis Radix/shadcn
- [ ] **State, Form & Data Fetching** *(Pilih 0 atau lebih)*: Pola pengambilan data dan pengelolaan state klien.
  - `frontend/state/rsc-server-fetch` (**RSC Server Fetch (Next.js)**): Pengambilan data awal di React Server Components dengan strategi cache eksplisit, Suspense streaming, dan invalidasi terarah *(Syarat: `frontend/framework/nextjs`)*
  - `frontend/state/tanstack-query` (**TanStack Query (Server State Klien)**): Pengelolaan server state asinkron di klien memakai TanStack Query dengan query key factory terpusat dan invalidasi mutasi rapi *(Syarat: Frontend React (Next.js / Vite))*
  - `frontend/state/rhf-zod` (**React Hook Form + Zod**): Pengelolaan form interaktif yang aksesibel dan type-safe memakai React Hook Form dengan skema validasi Zod *(Syarat: Frontend React (Next.js / Vite))*
  - `frontend/state/global-store` (**Client State Global (Zustand / Redux Toolkit)**): Pengelolaan client UI state lintas-komponen yang terisolasi dari server state, bebas kebocoran antar-request SSR, dan bebas token rahasia *(Syarat: Frontend React (Next.js / Vite))*
- [ ] **Level Testing Frontend** *(Pilih 1)*: Cakupan unit test, komponen, hingga E2E browser.
  - `frontend/testing/light` (**Testing Frontend Ringan (MVP)**): Unit test terfokus pada utility kritis, validasi skema Zod, dan parser/adapter API untuk iterasi cepat MVP
  - `frontend/testing/standard` (**Testing Frontend Standar (Vitest + Testing Library)**): Unit test logika dan component test berbasis perilaku pengguna memakai Vitest + React Testing Library
  - `frontend/testing/strict` (**Testing Frontend Ketat (Vitest + Testing Library + Playwright E2E)**): Cakupan penuh unit/component test, Playwright E2E alur kritis, uji keamanan sanitasi XSS, dan verifikasi aksesibilitas/offline
- [ ] **Target Deploy Frontend** *(Pilih 1)*: Platform hosting produksi untuk aplikasi frontend.
  - `frontend/deploy/docker` (**Deploy Frontend via Docker**): Packaging frontend sebagai container Docker multi-stage non-root (Next.js standalone atau static Vite) di belakang reverse proxy VPS
  - `frontend/deploy/vercel` (**Deploy Frontend via Vercel**): Hosting terkelola di Vercel dengan preview deployment per PR, pemisahan env Preview vs Production, dan auto-include platform secrets *(Otomatis tambah: `ops/secrets/platform-managed`)*
  - `frontend/deploy/vps-direct` (**Deploy Frontend Langsung di VPS (Nginx / Node / PM2)**): Penyajian frontend langsung di host VPS melalui Nginx statis atau proses Node.js terkelola PM2/systemd di belakang reverse proxy
  - `frontend/deploy/cloudflare` (**Deploy Frontend via Cloudflare Pages / Workers**): Hosting edge global memakai Cloudflare Pages atau Workers (OpenNext/Wrangler) dengan pemisahan env Preview vs Production dan auto-include platform secrets *(Otomatis tambah: `ops/secrets/platform-managed`)*
- [ ] **Add-ons & Bahasa Frontend** *(Pilih 0 atau lebih)*: Fitur opsional seperti lokalisasi, rich-content, atau offline queue.
  - `frontend/addons/single-locale` (**Single Locale (1 Bahasa Tanpa Framework i18n)**): Sentralisasi teks UI dan format lokal dalam satu bahasa secara rapi tanpa overhead library i18n penuh
  - `frontend/addons/rich-content` (**Rich-Content Renderer Aman (Markdown + KaTeX)**): Satu komponen renderer terpusat untuk Markdown dan rumus matematika KaTeX dengan sanitasi ketat, trust=false, dan isolasi error
  - `frontend/addons/offline-indexeddb` (**Offline Resilience (Antrean IndexedDB)**): Penyimpanan draft/mutasi lokal tahan putus jaringan memakai IndexedDB dengan sequence/idempotensi dan flush otomatis saat pulih atau pagehide
  - `frontend/addons/i18n` (**Multi-Bahasa (i18n)**): Dukungan multi-bahasa terstruktur dengan kamus bertipe, fallback locale, pemformatan Intl konsisten, dan routing locale
- [ ] **Core** *(Pilih 1)*: Pilihan untuk grup frontend/_core.
  - `frontend/_core` (**Frontend Core**): Standar inti frontend (pnpm, Atomic Design, folder-per-komponen, Search-Before-Create, 3 state wajib, mobile-first, a11y, keamanan render)

### B. Detail Spesifikasi Frontend yang Wajib Didefinisikan
- [ ] **Peta Host & Daftar Rute:** apakah 1 domain atau multi-subdomain (mis. `app.`, `admin.`, `auth.`), apa saja rute publik vs terproteksi, dan bagaimana role guard + validasi redirect `next`?
- [ ] **Arah Desain & Design System:** palet warna, tipografi, gaya komponen, mode terang/gelap, target responsif (mobile-first vs desktop-dense untuk portal internal), serta target aksesibilitas (WCAG AA & navigasi keyboard).
- [ ] **Keadaan Halaman Wajib:** perilaku loading (skeleton/spinner), empty state (pesan + aksi lanjut), dan pemetaan kode error API ke pesan pengguna tanpa membocorkan detail teknis.
- [ ] **Alur Klien Kritis:** apakah ada form panjang/multi-step, autosave/offline queue (IndexedDB), polling status transaksi, pemutar media, atau render konten dinamis buatan user (Markdown/LaTeX) yang wajib disanitasi ketat?
- [ ] **Batas Shared Package (bila Multi-App / MFE):** paket apa saja yang boleh dibagi antar aplikasi (UI primitif, api-client, auth-session, rich-content) dan larangan import lintas-app.

---

## 4. Checklist Diskusi `DATABASE`

*Lewati bagian ini jika domain `database` tidak aktif.*

### A. Keputusan Engine, Akses & Integritas (Opsi `dev-playbook`)
- [ ] **Engine Database** *(Pilih 1)*: Sistem database utama dan hosting yang digunakan.
  - `database/engine/postgres-vps` (**PostgreSQL Self-Hosted (VPS)**): PostgreSQL yang di-host mandiri di VPS dengan isolasi jaringan privat, ekstensi dasar, dan backup pg_dump/PITR
  - `database/engine/sqlite-local` (**SQLite Lokal (WAL Mode)**): Database SQLite berbasis file lokal dengan WAL mode, single-writer discipline, dan backup snapshot/Litestream
  - `database/engine/supabase` (**Supabase (Managed PostgreSQL)**): PostgreSQL terkelola berbasis Supabase dengan disiplin migrasi CLI, pemisahan staging/prod, dan aturan kunci anon vs service_role
- [ ] **Lapisan Akses Data** *(Pilih 1)*: ORM, query builder, atau SQL-first codegen (disaring sesuai bahasa backend).
  - `database/access/go-sqlc` (**Go sqlc + pgx**): Lapisan akses data SQL-first bertipe statis di Go memakai sqlc dan driver pgx/v5 tanpa ORM *(Syarat: Backend Go)*
  - `database/access/go-raw` (**Go Raw SQL (pgx / database/sql)**): Akses data SQL eksplisit ringan memakai database/sql atau pgx langsung di lapisan repository Go *(Syarat: Backend Go)*
  - `database/access/node-prisma` (**Node.js Prisma ORM**): Akses data type-safe di TypeScript/NestJS menggunakan Prisma Client dengan disiplin select eksplisit dan pencegahan N+1 *(Syarat: Backend Node.js (NestJS))*
  - `database/access/go-gorm` (**Go GORM**): Akses data Go berbasis GORM dengan larangan AutoMigrate di produksi, proteksi N+1, pemisahan model DB vs domain, dan transaksi eksplisit *(Syarat: Backend Go)*
  - `database/access/go-ent` (**Go Ent (Entity Framework)**): Akses data codegen graph-based type-safe di Go memakai Ent dengan definisi skema eksplisit, eager loading terukur, dan transaksi tx *(Syarat: Backend Go)*
  - `database/access/go-query-builder` (**Go Query Builder (Squirrel / Jet)**): Penyusunan query SQL dinamis yang aman dan terstruktur di Go menggunakan Squirrel atau Jet tanpa raw string concatenation *(Syarat: Backend Go)*
  - `database/access/node-drizzle` (**Node.js Drizzle ORM**): Lapisan akses data TypeScript SQL-like ringan dan type-safe memakai Drizzle ORM dengan migrasi eksplisit dan proyeksi kolom ketat *(Syarat: Backend Node.js (NestJS))*
  - `database/access/node-typeorm` (**Node.js TypeORM**): Akses data TypeScript berbasis Data Mapper TypeORM di NestJS dengan synchronize=false wajib, proyeksi kolom aman, dan QueryRunner transaksi *(Syarat: Backend Node.js (NestJS))*
  - `database/access/node-kysely` (**Node.js Kysely (Type-Safe SQL Query Builder)**): Query builder SQL murni bertipe statis di TypeScript memakai Kysely tanpa magic ORM, dengan tipe tabel tergenerate dan transaksi eksplisit *(Syarat: Backend Node.js (NestJS))*
- [ ] **Model Koneksi & Isolasi Hak Akses** *(Pilih 1)*: Cara database membatasi hak baca dan tulis per audiens.
  - `database/isolation/single-role` (**Single Role (1 Connection Pool)**): Isolasi akses sederhana memakai 1 role aplikasi runtime terpisah dari role migrasi/admin dengan otorisasi penuh di service layer
  - `database/isolation/multi-role` (**Multi-Role Isolation (db_owner + svc_*)**): Pemisahan ketat role database per audiens/layanan (db_owner khusus migrasi, svc_* runtime dengan prinsip least privilege dan uji negatif) *(Syarat: Database PostgreSQL atau Supabase)*
  - `database/isolation/rls` (**Row Level Security (RLS)**): Isolasi akses per baris di level PostgreSQL dengan ENABLE/FORCE ROW LEVEL SECURITY, policy eksplisit, dan konteks klaim/sesi *(Syarat: Database PostgreSQL atau Supabase)*
- [ ] **Tata Letak Skema** *(Pilih 1)*: Satu skema tunggal atau multi-skema per modul domain.
  - `database/schema/single-schema` (**Single Schema (public / default)**): Seluruh tabel berada di satu skema default (public pada Postgres/Supabase atau default SQLite) dengan penamaan tabel yang bersih
  - `database/schema/multi-schema` (**Multi-Schema Modular (Per Domain)**): Pemisahan tabel PostgreSQL ke dalam skema khusus per modul domain untuk menegakkan data boundary dan hak akses ketat *(Syarat: Database PostgreSQL atau Supabase)*
- [ ] **Model Tenancy** *(Pilih 1)*: Aplikasi tunggal atau multi-tenant dengan isolasi tenant_id.
  - `database/tenancy/single-tenant` (**Single-Tenant**): Satu organisasi/platform bersama tanpa kolom tenant_id global, dengan isolasi kepemilikan per user_id
  - `database/tenancy/multi-tenant` (**Multi-Tenant (Shared DB + tenant_id)**): Isolasi data antar organisasi/workspace dengan kolom tenant_id wajib terindeks, filter di setiap query/policy, dan uji lintas-tenant
- [ ] **Tool Migrasi Skema** *(Pilih 1)*: Alur migrasi SQL-first atau ORM-driven.
  - `database/migration/goose` (**Migrasi SQL-First (goose)**): Migrasi skema SQL murni berbasis goose (forward-only, expand-contract 3 tahap, dieksekusi terpisah sebelum app start)
  - `database/migration/prisma-migrate` (**Migrasi ORM-Driven (Prisma Migrate)**): Migrasi skema terkelola berbasis Prisma Migrate (migrate dev di lokal, migrate deploy terpisah di produksi, expand-contract 3 tahap) *(Syarat: `database/access/node-prisma`)*
  - `database/migration/golang-migrate` (**Migrasi SQL-First (golang-migrate)**): Migrasi SQL berbasis pasangan file .up.sql/.down.sql memakai golang-migrate dengan disiplin forward-only di produksi dan penanganan dirty state
  - `database/migration/dbmate` (**Migrasi SQL-First (dbmate)**): Tool migrasi SQL lintas-bahasa (Go/Node) berbasis dbmate dengan timestamp file, schema.sql snapshot opsional, dan eksekusi terpisah di deploy
  - `database/migration/typeorm-migration` (**Migrasi ORM-Driven (TypeORM Migration)**): Migrasi terkelola berbasis TypeORM CLI (migration:generate + review manual + migration:run terpisah sebelum app start) *(Syarat: `database/access/node-typeorm`)*
- [ ] **Pola Penghapusan Data** *(Pilih 1)*: Soft delete dengan deleted_at atau hard delete permanen.
  - `database/deletion/soft-delete` (**Soft Delete (deleted_at + Partial Unique Index)**): Penghapusan logis memakai deleted_at dengan indeks unik parsial, konsistensi filter query, dan prosedur anonimisasi PII akun
  - `database/deletion/hard-delete` (**Hard Delete + Anonimisasi Akun**): Penghapusan fisik langsung untuk entitas biasa dengan aturan FK eksplisit, disertai anonimisasi akun (bukan soft-delete global) untuk entitas historis/finansial
- [ ] **Pengelolaan Kolom updated_at** *(Pilih 1)*: Diperbarui lewat DB trigger atau dikelola lapisan aplikasi/ORM.
  - `database/timestamp/db-trigger` (**Strategi updated_at via Trigger Database**): Pembaruan kolom updated_at otomatis di level PostgreSQL memakai fungsi trigger bersama set_updated_at() *(Syarat: Database PostgreSQL atau Supabase)*
  - `database/timestamp/app-managed` (**Strategi updated_at Dikelola ORM / Aplikasi**): Pembaruan kolom updated_at UTC secara eksplisit di lapisan ORM (@updatedAt) atau helper repository/clock aplikasi
- [ ] **Caching & Background Jobs** *(Pilih 1)*: Strategi cache dan antrean tugas latar belakang.
  - `database/cache-jobs/none` (**Tanpa Cache / Broker Eksternal**): Arsitektur ramping tanpa Redis atau broker antrean eksternal, memanfaatkan database langsung dan cache in-memory terbatas
  - `database/cache-jobs/db-queue-river` (**DB-Backed Queue (River di PostgreSQL)**): Antrean pekerjaan latar belakang transaksional di atas PostgreSQL menggunakan River tanpa perlu Redis/broker terpisah *(Syarat: Database PostgreSQL atau Supabase, Backend Go)*
  - `database/cache-jobs/redis-valkey` (**Redis / Valkey (Caching, Rate Limit & Queue)**): Lapisan cache berkecepatan tinggi, rate limiting terdistribusi, dan background job queue (BullMQ/Asynq) di atas Redis atau Valkey
- [ ] **Level Disiplin Performa & Uji DB** *(Pilih 1)*: Cakupan seeding beban, EXPLAIN ANALYZE, dan uji hak akses CI.
  - `database/discipline/light` (**Disiplin Performa & Uji DB Ringan**): Seed dasar idempoten, indeks FK/query utama, dan verifikasi migrasi bersih dari database kosong untuk MVP
  - `database/discipline/strict` (**Disiplin Performa & Uji DB Ketat**): Seed idempoten, generator seed-load realistis, wajib EXPLAIN (ANALYZE, BUFFERS) jalur panas, dan uji negatif hak akses di CI
- [ ] **Add-ons Database** *(Pilih 0 atau lebih)*: Fitur opsional keamanan dan skalabilitas database.
  - `database/addons/connection-pooler` (**Connection Pooler (PgBouncer / Supavisor)**): Pooling koneksi PostgreSQL di mode transaksi dengan pemisahan DIRECT_URL untuk migrasi dan penanganan batasan prepared statement/session state *(Syarat: Database PostgreSQL atau Supabase)*
  - `database/addons/read-write-split` (**Read/Write Split (Primary + Read Replica)**): Pemisahan trafik tulis ke primary dan trafik baca berat/analitik ke read replica dengan jaminan read-after-write consistency *(Syarat: Database PostgreSQL atau Supabase)*
  - `database/addons/audit-log-ledger` (**Append-Only Audit Log & Ledger**): Tabel jejak audit dan buku besar finansial bersifat append-only dengan REVOKE UPDATE/DELETE serta trigger anti-modifikasi
  - `database/addons/column-encryption` (**Enkripsi Kolom Sensitif (AES-256-GCM + Key Rotation)**): Enkripsi tingkat aplikasi untuk kolom rahasia (bytea + enc_key_id) dengan kunci terpisah dari database dan backup DB
- [ ] **Core** *(Pilih 1)*: Pilihan untuk grup database/_core.
  - `database/_core` (**Database Core**): Standar inti database (UUID v7, konvensi snake_case, anti-float uang, text+CHECK, disiplin migrasi dan data)

### B. Detail Spesifikasi Database yang Wajib Didefinisikan
- [ ] **Daftar Entitas & Relasi Utama:** tabel inti per modul/skema, relasi FK (`ON DELETE` behavior), dan pemisahan kolom sensitif bila ada.
- [ ] **Matriks Hak Akses & Isolasi:** daftar role DB atau kebijakan RLS per audiens (siapa boleh `SELECT`/`INSERT`/`UPDATE`/`DELETE` pada tabel/kolom mana, serta tabel mana yang *append-only*).
- [ ] **Invarian Kritis di Level DB:** partial unique index (mis. 1 sesi aktif, 1 draft terbuka), `CHECK` constraint nilai status, trigger proteksi imutabilitas, dan kebutuhan row locking (`SELECT ... FOR UPDATE`).
- [ ] **Jalur Panas & Strategi Indeks:** query mana yang paling sering atau paling berat (autosave, pencarian, filter katalog, webhook, agregasi), indeks apa yang dibutuhkan, dan apakah ada tabel ber-write tinggi?
- [ ] **Data Seed & Migrasi:** data awal wajib (role, permission, kategori, akun uji) yang idempoten, serta aturan migrasi aman produksi (expand-contract untuk perubahan breaking).
- [ ] **Kebijakan Retensi, Privasi & Backup:** data mana yang di-soft-delete, hard-delete, atau dianonimisasi saat hapus akun; jadwal backup, target RPO/RTO, dan jadwal uji restore.

---

## 5. Checklist Diskusi `OPS & INFRASTRUKTUR`

*Lewati bagian ini jika domain `ops` tidak aktif.*

### A. Keputusan Infrastruktur & Secret (Opsi `dev-playbook`)
- [ ] **Reverse Proxy VPS** *(Pilih 1)*: Pengelola TLS dan routing publik di depan container.
  - `ops/proxy/caddy` (**Reverse Proxy Caddy**): Reverse proxy VPS berbasis Caddy dengan auto-HTTPS/TLS, header forwarding aman, dan pemisahan jalur layanan
  - `ops/proxy/nginx` (**Reverse Proxy Nginx**): Reverse proxy VPS berbasis Nginx dengan TLS ketat, forwarding header eksplisit, batas upload, dan kontrol buffering
  - `ops/proxy/none` (**Tanpa Reverse Proxy VPS (Platform Edge Managed)**): Tidak mengelola reverse proxy mandiri di VPS karena seluruh terminasi TLS dan routing ditangani platform hosting terkelola
- [ ] **Manajemen Secret** *(Pilih 0 atau lebih)*: Cara menyimpan dan menyuntikkan rahasia per environment.
  - `ops/secrets/env-vps` (**Secret Management Level 1 (Env VPS + GitHub Secrets)**): Pengelolaan rahasia untuk server VPS memakai .env lokal, GitHub Environment Secrets, dan file .env.prod chmod 600 / Docker Secrets
  - `ops/secrets/platform-managed` (**Secret Management Level 2 (Platform-Managed Env)**): Pengelolaan secret melalui dashboard/CLI platform terkelola (Vercel Environment Variables / Cloudflare Wrangler Secrets)
  - `ops/secrets/secret-manager` (**Secret Management Level 3 (Infisical / Doppler / Vault)**): Manajemen rahasia terpusat kelas tim/multi-VPS memakai secret manager dengan injeksi runtime, audit log akses, dan rotasi berkala
- [ ] **Core** *(Pilih 1)*: Pilihan untuk grup ops/_core.
  - `ops/_core` (**Infra & Ops Core**): Standar inti operasional (struktur ops/, Docker hygiene, isolasi jaringan container, urutan deploy/rollback, aturan secret universal)

### B. Detail Spesifikasi Ops yang Wajib Didefinisikan
- [ ] **Topologi Server & Jaringan:** jumlah VPS/platform hosting, layanan apa yang berada di jaringan privat (DB, Redis, API internal), dan port/path mana saja yang terbuka ke internet.
- [ ] **Lingkungan & Pemisahan Data:** pembagian environment (`local`, `staging`, `production`), domain tiap environment, dan larangan menyalin data produksi mentah ke lokal/staging.
- [ ] **Inventaris Environment & Secrets:** pemisahan Public Config vs Server Config vs Secret (kunci DB, JWT, `ENC_KEYS`, payment server key), penamaan prefiks di `.env.example`, serta rencana rotasi kunci.
- [ ] **Alur Deploy & Rollback:** urutan langkah deploy (backup singkat -> migrasi DB terpisah -> rollout container/app -> cek `/readyz`), jadwal pemeliharaan, dan langkah rollback tag Docker versi sebelumnya.
- [ ] **Observabilitas & Kapasitas:** rotasi log Docker, endpoint `/healthz` & `/readyz`, metrik/alert kunci (error rate, latency p95, saturasi DB pool, kapasitas disk VPS), serta runbook insiden dasar.

---

## 6. Checklist Diskusi `GIT, TIM & RILIS`

*Lewati bagian ini jika domain `git` tidak aktif.*

### A. Keputusan Alur Git & Rilis (Opsi `dev-playbook`)
- [ ] **Strategi Branching** *(Pilih 1)*: Alur branch pengembangan hingga rilis produksi.
  - `git/branching/main-staging` (**Branching main + staging**): Alur dua branch persisten (main untuk produksi, staging untuk integrasi) dengan feature branch pendek dari staging
  - `git/branching/trunk-main` (**Trunk-Based Development (main + feature branch pendek)**): Satu branch utama main yang selalu siap deploy dengan feature branch berumur pendek (jam sampai 1-2 hari)
- [ ] **Skala Tim & Alur PR** *(Pilih 1)*: Review solo ringan atau multi-peran dengan CODEOWNERS.
  - `git/team/solo` (**Tim Solo / Kecil (PR & Self-Review Ringan)**): Alur review cepat tanpa CODEOWNERS kompleks, mengandalkan cek CI otomatis dan self-review checklist sebelum merge
  - `git/team/multi-role` (**Tim Multi-Role (CODEOWNERS & Review Lintas Domain)**): Kepemilikan kode per path melalui .github/CODEOWNERS dengan review wajib lintas peran untuk kontrak, skema DB, dan infrastruktur
- [ ] **Strategi Tag Versioning** *(Pilih 1)*: Tag tunggal seluruh monorepo atau terpisah per unit.
  - `git/versioning/unified` (**Unified Versioning (Satu Tag SemVer Monorepo)**): Satu versi SemVer bersama (vMAJOR.MINOR.PATCH) untuk seluruh monorepo dengan satu CHANGELOG.md terpadu
  - `git/versioning/scoped` (**Scoped Versioning (Tag Independen per Unit)**): Versi SemVer independen per layanan atau aplikasi monorepo (backend@1.0.0, frontend/web@1.0.0) dengan changelog terkelompok per unit
- [ ] **Core** *(Pilih 1)*: Pilihan untuk grup git/_core.
  - `git/_core` (**Git & CI/CD Core**): Standar inti Git (monorepo, Conventional Commits bottom-up, GitHub Actions path-based, SemVer + CHANGELOG + anti :latest, gating coding agent)

### B. Detail Spesifikasi Alur Kerja yang Wajib Didefinisikan
- [ ] **Tata Letak Folder Monorepo:** daftar folder root (`frontend/`, `backend/`, `db/`, `contracts/`, `ops/`, `docs/`) dan aturan siapa pemilik/reviewer masing-masing area (`CODEOWNERS` bila multi-role).
- [ ] **Milestone & Rencana Pengerjaan:** urutan fase pengerjaan (M0 fondasi, M1 auth, dst.), gerbang keputusan yang masih `[Terbuka]`, dan definisi siap rilis.
- [ ] **Quality Gate di CI & Gating Produksi:** pemeriksaan wajib per PR (lint, typecheck, test, validasi migrasi/kontrak, scan secret) serta aksi yang wajib menunggu izin eksplisit (buat repo, push besar, tag rilis, deploy produksi).

---

## 7. Transisi ke Tahap 2: Menarik Aturan `dev-playbook`

Setelah seluruh poin di atas selesai didiskusikan, disepakati (`[Putusan]`), dan dokumen spec proyek sudah ditulis:

1. **Siapkan Formulir Pemilihan:** buka `PLAYBOOK_FORM.md` (atau buat lewat `pnpm dlx github:Ardiyanto24/dev-playbook form`) lalu centang `- [x]` pada domain aktif dan setiap ID modul yang disepakati di Bagian 1 sampai 6.
2. **Pratinjau & Validasi Kompatibilitas (tanpa menulis file):**
   ```bash
   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md --dry-run
   ```
3. **Kompilasi Panduan Teknis Final ke Proyek:**
   ```bash
   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md
   ```
4. **Tautkan Dokumen Spec di `AGENTS.md`:** pastikan daftar tautan dokumen spec hasil Tahap 1 tercatat rapi di Bagian 1 `AGENTS.md`, dan catat pengecualian teknis (jika ada) pada bagian `## Override Khusus Proyek`.
