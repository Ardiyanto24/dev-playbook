---
id: database/addons/read-write-split
domain: database
group: addons
title: Read/Write Split (Primary + Read Replica)
description: Pemisahan trafik tulis ke primary dan trafik baca berat/analitik ke read replica dengan jaminan read-after-write consistency
order: 86
requires:
  - db:postgres-like
---

<!-- target: database -->
## Add-on Database: Read/Write Split (Primary + Read Replica)

1. **Batas Konsistensi & Replication Lag:**
   - Read replica bersifat **asinkron** (memiliki replication lag mulai beberapa milidetik hingga detik saat beban tinggi).
   - **Wajib ke Primary:** seluruh transaksi tulis (`INSERT`/`UPDATE`/`DELETE`), pemeriksaan otorisasi/saldo kritis, alur checkout/pembayaran, dan pembacaan segera setelah tulis (*read-after-write*, mis. halaman detail langsung sesudah user menekan Simpan).
   - **Cocok ke Replica:** pencarian katalog publik, dashboard laporan/analitik, ekspor CSV, dan agregasi berat yang toleran terhadap jeda singkat.

<!-- checklist -->
- [ ] Operasi tulis, verifikasi saldo/otorisasi kritis, dan jalur read-after-write selalu diarahkan ke Primary
- [ ] Query baca berat/analitik yang toleran lag diarahkan ke Read Replica

<!-- target: backend -->
## Routing Pool Primary vs Replica di Backend

- Sediakan dua pool eksplisit (`primaryDB` dan `replicaDB`) di lapisan persistence; buat default mengarah ke `primaryDB` dan arahkan ke `replicaDB` hanya secara eksplisit pada metode repository baca non-kritis agar tidak pernah terjadi bug baca data basi secara tak sengaja.
- Siapkan fallback aman ke `primaryDB` (atau circuit breaker) bila replica mengalami lag tinggi atau sedang restart.

<!-- checklist -->
- [ ] Repository menggunakan `primaryDB` sebagai default dan hanya memanggil `replicaDB` secara eksplisit pada query baca toleran-lag

<!-- target: ops -->
## Operasional Streaming Replication & Monitoring Lag

- Pantau metrik **replication lag** (`pg_stat_replication` / `pg_last_xact_replay_timestamp()`) dan pasang alert bila lag melewati ambang SLA (mis. > 5 detik).
- Konfigurasikan `hot_standby_feedback` atau `max_standby_streaming_delay` secara sadar agar query laporan panjang di replica tidak terus dibatalkan oleh conflict replay WAL.
- Pastikan koneksi replica dan primary memakai nama host terpisah (`DATABASE_URL` dan `DATABASE_REPLICA_URL`) di `.env.example`.

<!-- checklist -->
- [ ] Alert replication lag aktif di monitoring dan `DATABASE_REPLICA_URL` terpisah jelas dari `DATABASE_URL` di `.env.example`
