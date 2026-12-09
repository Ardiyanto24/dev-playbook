---
id: backend/_core
domain: backend
group: _core
title: Backend Core
description: Standar inti backend (Docker packaging, konfigurasi fail-fast, logging JSON, healthcheck, keamanan boundary)
order: 10
---

## Prinsip Inti & Standar Runtime Backend

Seluruh layanan backend wajib mematuhi standar produksi berikut tanpa pengecualian:

1. **Docker Packaging Standar:**
   - Setiap layanan backend dibangun memakai **multi-stage `Dockerfile`** dengan base image runtime minimal (mis. `distroless`, `alpine`, atau `node:22-slim`) dan berjalan sebagai **non-root user**.
   - Proses server wajib menangani sinyal `SIGTERM` dan `SIGINT` dengan **graceful shutdown** (berhenti menerima koneksi baru, menunggu request aktif selesai sampai batas waktu tertentu, lalu menutup pool DB/worker dengan rapi).
   - Migrasi database **dilarang** dijalankan otomatis di dalam startup server HTTP; migrasi selalu dieksekusi sebagai langkah deploy terpisah sebelum container aplikasi baru menyala.
2. **Konfigurasi Fail-Fast & `.env.example`:**
   - Seluruh pembacaan environment variable dipusatkan di satu modul `config`.
   - Validasi seluruh variabel wajib dilakukan di awal startup (**fail-fast**): jika ada konfigurasi hilang atau tidak valid, aplikasi segera berhenti dengan pesan error yang menyebut nama variabel (tanpa mencetak nilainya).
   - Setiap variabel environment baru wajib didaftarkan di `.env.example` dengan nilai dummy aman beserta komentar singkat.
3. **Structured JSON Logging & Redaksi Rahasia:**
   - Gunakan structured JSON logging (`log/slog` di Go atau `pino` di Node.js) dengan field standar: `timestamp`, `level`, `msg`, `request_id`, `method`, `path`, `status`, `latency_ms`.
   - **Dilarang keras** mencetak password, token sesi, header `Authorization`, cookie, API key, kunci enkripsi, atau payload PII mentah ke log. Pasang daftar redaksi di konfigurasi logger.
4. **Endpoint Kesehatan & HTTP Timeouts:**
   - Sediakan `/healthz` (liveness: proses hidup, tanpa query DB) dan `/readyz` (readiness: memverifikasi koneksi DB dan dependensi kritis siap menerima trafik).
   - Atur timeout HTTP secara eksplisit (`ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, `IdleTimeout`) serta batas ukuran body request (`max body size`) untuk mencegah serangan slowloris dan konsumsi memori tak terkendali.
5. **Keamanan Boundary & Integritas Data:**
   - Validasi seluruh input (path param, query, header, body JSON) di lapisan boundary HTTP sebelum menyentuh service.
   - **Anti-float untuk nilai uang:** gunakan integer satuan terkecil (`int64`, mis. rupiah penuh atau sen) atau tipe `decimal` presisi tetap; dilarang menggunakan `float32`/`float64`/`number` desimal untuk aritmetika finansial.
   - Hash kata sandi menggunakan algoritma tahan brute-force modern (**Argon2id** sebagai pilihan utama, atau **bcrypt** cost >= 12) dan bandingkan rahasia dengan perbandingan *constant-time*.
   - **Larangan kebocoran galat:** jangan pernah mengembalikan raw SQL error, nama tabel/kolom internal, atau stack trace ke respons HTTP klien. Catat detail lengkap hanya di log server terkait `request_id`.

<!-- checklist -->
- [ ] Dockerfile backend menggunakan multi-stage build, non-root user, dan server menangani SIGTERM dengan graceful shutdown
- [ ] Seluruh konfigurasi env terpusat dengan validasi fail-fast dan variabel baru terdaftar di `.env.example`
- [ ] Logging berbentuk JSON terstruktur dengan redaksi rahasia (tanpa token, cookie, password, atau PII sensitif)
- [ ] Endpoint `/healthz` dan `/readyz` aktif serta HTTP timeouts dan batas ukuran body dikonfigurasi eksplisit
- [ ] Input divalidasi di boundary, nilai uang bebas float, password memakai Argon2id/bcrypt, dan respons error tidak membocorkan raw DB error atau stack trace
