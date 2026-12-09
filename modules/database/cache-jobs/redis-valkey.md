---
id: database/cache-jobs/redis-valkey
domain: database
group: cache-jobs
title: Redis / Valkey (Caching, Rate Limit & Queue)
description: Lapisan cache berkecepatan tinggi, rate limiting terdistribusi, dan background job queue (BullMQ/Asynq) di atas Redis atau Valkey
order: 72
conflicts:
  - database/cache-jobs/none
  - database/cache-jobs/db-queue-river
---

<!-- target: database -->
## Caching & Queue: Batas Sumber Kebenaran Redis / Valkey

- **Bukan Sumber Kebenaran Permanen:** data bisnis utama (akun, transaksi, saldo, entitas domain) **selalu** bertahan di database relasional utama; Redis/Valkey hanya dipakai untuk cache, rate limit, sesi sementara, dan antrean pekerjaan asinkron.
- Rancang seluruh cache agar sistem tetap berfungsi dengan aman (*graceful degradation* ke DB) bila cache di-flush atau mengalami eviction.

<!-- checklist -->
- [ ] Redis/Valkey tidak dijadikan satu-satunya penyimpanan data bisnis permanen

<!-- target: backend -->
## Disiplin Cache, TTL & Worker (BullMQ / Asynq)

1. **Key Namespace & TTL Wajib:**
   - Gunakan prefix namespace konsisten (`{app}:{env}:{domain}:{id}`) dan **selalu** tetapkan TTL eksplisit pada setiap cache key (jangan membuat key cache tanpa kedaluwarsa kecuali memang struktur queue terkelola).
   - Terapkan strategi invalidasi cache yang jelas saat data sumber berubah (delete-on-write / versioned key) agar data basi tidak bertahan lama.
2. **Idempotensi Worker & Dead-Letter Handling:**
   - Jalankan worker queue (`BullMQ` di Node/NestJS atau `Asynq` di Go) dengan batas konkurensi, backoff eksponensial, batas `attempts`, dan pemeriksaan job gagal (dead-letter / failed queue) agar error permanen terpantau.
   - Setiap job handler **wajib idempoten** (aman dijalankan ulang tanpa efek samping ganda) dan memanggil penutupan koneksi worker rapi saat menerima `SIGTERM`.
   - Pisahkan koneksi/prefix Redis untuk cache (kebijakan eviction `allkeys-lru`) vs queue (`noeviction`) agar antrean job tidak pernah terhapus diam-diam saat memori penuh.

<!-- checklist -->
- [ ] Setiap cache key memiliki namespace konsisten, TTL eksplisit, dan strategi invalidasi saat data diubah
- [ ] Seluruh job handler (BullMQ/Asynq) bersifat idempoten, memiliki retry backoff + batas percobaan, dan menutup worker rapi saat `SIGTERM`
- [ ] Penggunaan memori cache tidak menyebabkan eviction pada antrean job (`noeviction` untuk queue)

<!-- target: ops -->
## Operasional & Isolasi Redis / Valkey

1. **Isolasi Jaringan & Autentikasi:**
   - Port `6379` **dilarang keras** di-bind ke `0.0.0.0` publik; Redis/Valkey hanya boleh berjalan pada jaringan internal Docker/VPC dan wajib menyetel password (`requirepass` / ACL).
2. **Batas Memori & Kebijakan Eviction:**
   - Tetapkan `maxmemory` eksplisit sesuai RAM VPS dan pilih `maxmemory-policy` tepat (`noeviction` bila menampung queue BullMQ/Asynq, atau pisahkan instance/container cache dengan `allkeys-lru`).
   - Aktifkan persistensi AOF ringan (`appendonly yes`) pada instance yang menyimpan job queue agar antrean tidak hilang saat restart container.

<!-- checklist -->
- [ ] Port `6379` Redis/Valkey terisolasi di jaringan privat dengan autentikasi aktif (tidak terbuka ke publik)
- [ ] `maxmemory`, `maxmemory-policy`, dan persistensi AOF (untuk queue) dikonfigurasi eksplisit di `ops/`
