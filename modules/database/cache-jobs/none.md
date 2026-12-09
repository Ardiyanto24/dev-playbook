---
id: database/cache-jobs/none
domain: database
group: cache-jobs
title: Tanpa Cache / Broker Eksternal
description: Arsitektur ramping tanpa Redis atau broker antrean eksternal, memanfaatkan database langsung dan cache in-memory terbatas
order: 70
conflicts:
  - database/cache-jobs/db-queue-river
  - database/cache-jobs/redis-valkey
---

<!-- target: database -->
## Caching & Background Jobs: Tanpa Broker Eksternal

- Database utama menjadi satu-satunya komponen stateful; optimalkan query dengan indeks yang tepat sebelum mempertimbangkan lapisan cache terpisah.
- Jika suatu saat kebutuhan tugas latar belakang asinkron meningkat (email massal, pemrosesan file berat), lakukan `reconfigure` untuk mengaktifkan DB-backed queue atau Redis/Valkey daripada membuat cron ad-hoc tanpa idempotensi.

<!-- checklist -->
- [ ] Jalur baca utama dioptimalkan dengan indeks database tanpa menambah infrastruktur broker yang belum dibutuhkan

<!-- target: backend -->
## In-Memory Cache Tipis & Tugas Sinkron Terkendali

- Jika diperlukan cache memori singkat di dalam proses (mis. konfigurasi statis atau lookup sesi singkat <= 30 detik), wajib memiliki **batas ukuran maksimum (LRU/max entries)** dan **TTL singkat** agar memori proses tidak bocor.
- Tugas yang berjalan di luar respons HTTP (goroutine/async fire-and-forget) dilarang dipakai untuk pekerjaan yang tidak boleh hilang (seperti pembayaran atau pengiriman notifikasi penting); bila butuh jaminan eksekusi, naikkan ke job queue persisten.

<!-- checklist -->
- [ ] Cache in-memory (jika ada) memiliki batas ukuran maksimum dan TTL pendek agar tidak menyebabkan memory leak
- [ ] Tidak ada goroutine/async fire-and-forget tanpa jaminan persistensi untuk operasi bisnis kritis
