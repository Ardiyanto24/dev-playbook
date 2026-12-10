import type { Catalog } from "./catalog.js";
import {
  DOMAIN_META,
  formatRequirementLabel,
  getGroupMeta,
  sortGroupNames,
} from "./groups.js";
import type { ParsedModule } from "./parser.js";
import { DOMAINS, type ModuleDomain } from "./schema.js";

function formatOptionLine(mod: ParsedModule): string {
  const tags: string[] = [];
  if (mod.frontmatter.requires.length > 0) {
    tags.push(`Syarat: ${mod.frontmatter.requires.map(formatRequirementLabel).join(", ")}`);
  }
  if (mod.frontmatter.auto_include.length > 0) {
    tags.push(`Otomatis tambah: ${mod.frontmatter.auto_include.map((id) => `\`${id}\``).join(", ")}`);
  }
  const suffix = tags.length > 0 ? ` *(${tags.join(" | ")})*` : "";
  return `  - \`${mod.frontmatter.id}\` (**${mod.frontmatter.title}**): ${mod.frontmatter.description}${suffix}`;
}

function renderCatalogGroupsForDomain(catalog: Catalog, domain: ModuleDomain): string[] {
  const groups = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
  const lines: string[] = [];

  for (const group of groups) {
    const meta = getGroupMeta(domain, group);
    const mods = catalog
      .getModulesByDomain(domain)
      .filter((m) => m.frontmatter.group === group);
    if (mods.length === 0) continue;

    const modeLabel = meta.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
    lines.push(`- [ ] **${meta.title}** *(${modeLabel})*: ${meta.description}`);
    for (const mod of mods) {
      lines.push(formatOptionLine(mod));
    }
  }

  return lines;
}

export function generateSpecChecklist(catalog: Catalog): string {
  const nonCoreCount = catalog.modules.filter((m) => m.frontmatter.group !== "_core").length;

  const lines: string[] = [
    `<!-- dev-playbook-spec-checklist | catalog v${catalog.version} -->`,
    `<!-- Dihasilkan otomatis dari katalog dev-playbook (${catalog.modules.length} modul, ${nonCoreCount} opsi pilihan, ${catalog.presets.length} preset). -->`,
    "",
    "# Checklist Diskusi Spesifikasi Proyek (`dev-playbook`)",
    "",
    "Dokumen ini adalah **panduan wawancara dan ceklist diskusi awal (Tahap 1)** untuk AI coding agent dan pemilik proyek sebelum menulis kode atau menarik aturan teknis final dari `dev-playbook`.",
    "",
    "---",
    "",
    "## Instruksi untuk AI Coding Agent",
    "",
    "Ikuti protokol berikut saat memandu user menyusun dokumen spesifikasi proyek:",
    "",
    "1. **Diskusi bertahap, bukan membanjiri pertanyaan:** bahas satu domain atau satu kelompok keputusan per giliran. Tawarkan opsi konkret dari daftar di bawah beserta trade-off singkatnya.",
    "2. **Tandai status setiap keputusan** di dokumen spec yang Anda tulis:",
    "   - **`[Putusan]`**: sudah disepakati dan dikunci.",
    "   - **`[Usulan]`**: arah default sementara yang masih bisa diubah.",
    "   - **`[Terbuka]`**: butuh data tambahan atau keputusan lanjutan sebelum eksekusi.",
    "3. **Hormati kompatibilitas antar-opsi:** perhatikan keterangan *(Syarat: ...)* pada setiap opsi agar keputusan di Backend, Frontend, Database, Bridges, dan Ops tidak saling bertabrakan.",
    "4. **Output Tahap 1:** susun dokumen spec proyek sesuai skalanya (mis. satu file `docs/PRD.md` / `docs/SPEC.md` untuk proyek kecil, atau terpisah `docs/shared-contract.md`, `docs/backend-spec.md`, `docs/frontend-spec.md`, `docs/database-spec.md`, `docs/ops-spec.md` untuk proyek menengah/besar).",
    "5. **Jembatan ke Tahap 2 (Tarik Aturan `dev-playbook`):** setelah seluruh poin kritis berstatus `[Putusan]`, petakan seluruh ID modul terpilih ke `PLAYBOOK_FORM.md`, jalankan pratinjau validasi, lalu kompilasi panduan teknis proyek (lihat Bagian 7 di bawah).",
    "",
    "---",
    "",
    "## 0. Konteks Produk, Ruang Lingkup & Preset Awal",
    "",
    "### A. Definisi Produk & Batasan Bisnis",
    "- [ ] **Tujuan & Masalah Utama:** apa masalah yang diselesaikan, siapa pengguna utamanya, dan metrik keberhasilan MVP?",
    "- [ ] **Ruang Lingkup MVP vs Fase Lanjut:** fitur mana yang wajib masuk rilis pertama, dan mana yang eksplisit ditunda?",
    "- [ ] **Daftar Aktor / Role Bisnis:** siapa saja peran pengguna (mis. publik, user/member, staff, admin) dan apa batas akses masing-masing?",
    "- [ ] **Garis Merah Bisnis (Red Lines):** aturan keras yang tidak boleh dilanggar di seluruh lapisan (mis. kebocoran data sensitif antar-role, konsistensi finansial/transaksi, privasi data).",
    "- [ ] **Daftar Modul Domain Proyek:** pecah sistem menjadi modul bisnis yang jelas (mis. `auth`, `catalog`, `billing`, `orders`, `reporting`).",
    "- [ ] **Integrasi Pihak Ketiga:** payment gateway, OAuth provider, layanan email/SMS/push, object storage (S3/R2/GCS), atau API eksternal apa saja yang dipakai?",
    "- [ ] **Domain Panduan Aktif:** tentukan domain mana saja yang dipakai proyek ini:",
    ...DOMAINS.map(
      (d) => `  - \`${d}\` (**${DOMAIN_META[d].label}** -> \`${DOMAIN_META[d].guideFile}\`): ${DOMAIN_META[d].description}`,
    ),
    "",
    "### B. Cek Cepat Preset Siap Pakai (Opsional)",
    "Jika profil proyek cocok dengan salah satu preset berikut, gunakan sebagai titik awal diskusi lalu sesuaikan per bagian:",
    "",
    "| Preset ID | Domain Aktif | Ringkasan Stack |",
    "|---|---|---|",
    ...catalog.presets.map(
      (p) =>
        `| \`${p.config.id}\` | ${p.config.domains.join(", ")} | ${p.config.description} |`,
    ),
    "",
    "---",
    "",
    "## 1. Checklist Diskusi `BACKEND`",
    "",
    "*Lewati bagian ini jika domain `backend` tidak aktif (mis. proyek frontend-only atau BaaS murni tanpa custom API).*",
    "",
    "### A. Keputusan Arsitektur & Stack (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "backend"),
    "",
    "### B. Detail Spesifikasi Backend yang Wajib Didefinisikan",
    "- [ ] **Batas Modul & Kepemilikan Data:** modul mana pemilik tabel/entitas apa, dan bagaimana komunikasi tulis antar-modul dilakukan (interface internal, event, atau API)?",
    "- [ ] **Alur Autentikasi, Sesi & Otorisasi:** metode pendaftaran/login per role, masa berlaku sesi/token, kebutuhan 2FA/MFA, RBAC/permissions, serta kebijakan lupa password & rotasi sesi.",
    "- [ ] **Transaksi & Konsistensi:** operasi mana yang wajib atomik dalam 1 transaksi DB, operasi mana yang butuh header `Idempotency-Key`, dan bagaimana penanganan race condition/konkurensi?",
    "- [ ] **Background Jobs & Penjadwalan:** proses asinkron apa saja yang dibutuhkan (email, pemrosesan file, agregasi statistik, penyapu kedaluwarsa, rekonsiliasi) beserta kebijakan retry?",
    "- [ ] **Integrasi Eksternal & Webhook:** bagaimana verifikasi signature webhook, penyimpanan event idempoten, verifikasi ulang status ke provider, dan fallback saat provider lambat/down?",
    "- [ ] **Upload & Pemrosesan File:** jenis file yang diizinkan, batas ukuran, validasi ekstensi & magic bytes, alur Presigned URL ke object storage privat, serta sanitasi/re-encode bila perlu.",
    "- [ ] **Aritmetika Sensitif & Audit Log:** apakah ada perhitungan uang/kuota (wajib integer/decimal anti-float, aturan pembulatan) dan aksi sensitif apa saja yang wajib tercatat di audit log?",
    "- [ ] **Rate Limiting, Error Catalog & Env:** endpoint mana yang butuh rate limit (login, OTP, checkout, upload), daftar kode galat domain (`domain.alasan`), serta daftar konfigurasi environment backend.",
    "",
    "---",
    "",
    "## 2. Checklist Diskusi `KOMUNIKASI LINTAS-DOMAIN (BRIDGES)`",
    "",
    "*Wajib dibahas bila proyek mengaktifkan minimal 2 domain inti (`frontend`, `backend`, `database`). Setiap pilihan di sini otomatis menyinkronkan aturan di kedua sisi.*",
    "",
    "### A. Keputusan Kontrak & Komunikasi (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "bridge"),
    "",
    "### B. Detail Kontrak Bersama yang Wajib Didefinisikan",
    "- [ ] **Strategi Pagination:** endpoint mana memakai Cursor (`cursor`/`limit`) dan mana memakai Offset (`page`/`limit`), plus batas maksimum item per halaman?",
    "- [ ] **Konvensi Tipe Payload:** format ID (UUID v7), format waktu (RFC 3339 UTC), format nominal uang, dan format standar error (`application/problem+json` atau setara).",
    "- [ ] **Kepemilikan & Alur Perubahan Kontrak:** siapa yang mengubah skema OpenAPI/GraphQL/Protobuf, bagaimana versioning (`/v1` -> `/v2`), dan aturan perubahan breaking vs aditif?",
    "- [ ] **Aturan Akses Aset Privat:** apakah gambar/dokumen/media memakai signed URL berumur pendek atau domain aset terpisah tanpa cookie?",
    "",
    "---",
    "",
    "## 3. Checklist Diskusi `FRONTEND`",
    "",
    "*Lewati bagian ini jika domain `frontend` tidak aktif (mis. proyek backend API/service saja).*",
    "",
    "### A. Keputusan Arsitektur & Stack (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "frontend"),
    "",
    "### B. Detail Spesifikasi Frontend yang Wajib Didefinisikan",
    "- [ ] **Peta Host & Daftar Rute:** apakah 1 domain atau multi-subdomain (mis. `app.`, `admin.`, `auth.`), apa saja rute publik vs terproteksi, dan bagaimana role guard + validasi redirect `next`?",
    "- [ ] **Arah Desain & Design System:** palet warna, tipografi, gaya komponen, mode terang/gelap, target responsif (mobile-first vs desktop-dense untuk portal internal), serta target aksesibilitas (WCAG AA & navigasi keyboard).",
    "- [ ] **Keadaan Halaman Wajib:** perilaku loading (skeleton/spinner), empty state (pesan + aksi lanjut), dan pemetaan kode error API ke pesan pengguna tanpa membocorkan detail teknis.",
    "- [ ] **Alur Klien Kritis:** apakah ada form panjang/multi-step, autosave/offline queue (IndexedDB), polling status transaksi, pemutar media, atau render konten dinamis buatan user (Markdown/LaTeX) yang wajib disanitasi ketat?",
    "- [ ] **Batas Shared Package (bila Multi-App / MFE):** paket apa saja yang boleh dibagi antar aplikasi (UI primitif, api-client, auth-session, rich-content) dan larangan import lintas-app.",
    "",
    "---",
    "",
    "## 4. Checklist Diskusi `DATABASE`",
    "",
    "*Lewati bagian ini jika domain `database` tidak aktif.*",
    "",
    "### A. Keputusan Engine, Akses & Integritas (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "database"),
    "",
    "### B. Detail Spesifikasi Database yang Wajib Didefinisikan",
    "- [ ] **Daftar Entitas & Relasi Utama:** tabel inti per modul/skema, relasi FK (`ON DELETE` behavior), dan pemisahan kolom sensitif bila ada.",
    "- [ ] **Matriks Hak Akses & Isolasi:** daftar role DB atau kebijakan RLS per audiens (siapa boleh `SELECT`/`INSERT`/`UPDATE`/`DELETE` pada tabel/kolom mana, serta tabel mana yang *append-only*).",
    "- [ ] **Invarian Kritis di Level DB:** partial unique index (mis. 1 sesi aktif, 1 draft terbuka), `CHECK` constraint nilai status, trigger proteksi imutabilitas, dan kebutuhan row locking (`SELECT ... FOR UPDATE`).",
    "- [ ] **Jalur Panas & Strategi Indeks:** query mana yang paling sering atau paling berat (autosave, pencarian, filter katalog, webhook, agregasi), indeks apa yang dibutuhkan, dan apakah ada tabel ber-write tinggi?",
    "- [ ] **Data Seed & Migrasi:** data awal wajib (role, permission, kategori, akun uji) yang idempoten, serta aturan migrasi aman produksi (expand-contract untuk perubahan breaking).",
    "- [ ] **Kebijakan Retensi, Privasi & Backup:** data mana yang di-soft-delete, hard-delete, atau dianonimisasi saat hapus akun; jadwal backup, target RPO/RTO, dan jadwal uji restore.",
    "",
    "---",
    "",
    "## 5. Checklist Diskusi `OPS & INFRASTRUKTUR`",
    "",
    "*Lewati bagian ini jika domain `ops` tidak aktif.*",
    "",
    "### A. Keputusan Infrastruktur & Secret (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "ops"),
    "",
    "### B. Detail Spesifikasi Ops yang Wajib Didefinisikan",
    "- [ ] **Topologi Server & Jaringan:** jumlah VPS/platform hosting, layanan apa yang berada di jaringan privat (DB, Redis, API internal), dan port/path mana saja yang terbuka ke internet.",
    "- [ ] **Lingkungan & Pemisahan Data:** pembagian environment (`local`, `staging`, `production`), domain tiap environment, dan larangan menyalin data produksi mentah ke lokal/staging.",
    "- [ ] **Inventaris Environment & Secrets:** pemisahan Public Config vs Server Config vs Secret (kunci DB, JWT, `ENC_KEYS`, payment server key), penamaan prefiks di `.env.example`, serta rencana rotasi kunci.",
    "- [ ] **Alur Deploy & Rollback:** urutan langkah deploy (backup singkat -> migrasi DB terpisah -> rollout container/app -> cek `/readyz`), jadwal pemeliharaan, dan langkah rollback tag Docker versi sebelumnya.",
    "- [ ] **Observabilitas & Kapasitas:** rotasi log Docker, endpoint `/healthz` & `/readyz`, metrik/alert kunci (error rate, latency p95, saturasi DB pool, kapasitas disk VPS), serta runbook insiden dasar.",
    "",
    "---",
    "",
    "## 6. Checklist Diskusi `GIT, TIM & RILIS`",
    "",
    "*Lewati bagian ini jika domain `git` tidak aktif.*",
    "",
    "### A. Keputusan Alur Git & Rilis (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "git"),
    "",
    "### B. Detail Spesifikasi Alur Kerja yang Wajib Didefinisikan",
    "- [ ] **Tata Letak Folder Monorepo:** daftar folder root (`frontend/`, `backend/`, `db/`, `contracts/`, `ops/`, `docs/`) dan aturan siapa pemilik/reviewer masing-masing area (`CODEOWNERS` bila multi-role).",
    "- [ ] **Milestone & Rencana Pengerjaan:** urutan fase pengerjaan (M0 fondasi, M1 auth, dst.), gerbang keputusan yang masih `[Terbuka]`, dan definisi siap rilis.",
    "- [ ] **Quality Gate di CI & Gating Produksi:** pemeriksaan wajib per PR (lint, typecheck, test, validasi migrasi/kontrak, scan secret) serta aksi yang wajib menunggu izin eksplisit (buat repo, push besar, tag rilis, deploy produksi).",
    "",
    "---",
    "",
    "## 7. Transisi ke Tahap 2: Menarik Aturan `dev-playbook`",
    "",
    "Setelah seluruh poin di atas selesai didiskusikan, disepakati (`[Putusan]`), dan dokumen spec proyek sudah ditulis:",
    "",
    "1. **Siapkan Formulir Pemilihan:** buka `PLAYBOOK_FORM.md` (atau buat lewat `pnpm dlx github:Ardiyanto24/dev-playbook form`) lalu centang `- [x]` pada domain aktif dan setiap ID modul yang disepakati di Bagian 1 sampai 6.",
    "2. **Pratinjau & Validasi Kompatibilitas (tanpa menulis file):**",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md --dry-run",
    "   ```",
    "3. **Kompilasi Panduan Teknis Final ke Proyek:**",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md",
    "   ```",
    "4. **Tautkan Dokumen Spec di `AGENTS.md`:** pastikan daftar tautan dokumen spec hasil Tahap 1 tercatat rapi di Bagian 1 `AGENTS.md`, dan catat pengecualian teknis (jika ada) pada bagian `## Override Khusus Proyek`.",
    "",
  ];

  return lines.join("\n");
}
