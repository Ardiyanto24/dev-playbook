---
id: backend/monitoring/none
domain: backend
group: monitoring
title: Monitoring Lokal (Structured Logs Only)
description: Observabilitas ringan berbasis structured JSON logs dan healthcheck tanpa layanan eksternal berbayar
order: 80
conflicts:
  - backend/monitoring/sentry
  - backend/monitoring/metrics-stack
---

<!-- target: backend -->
## Observabilitas Backend: Structured Logs Lokal

Tanpa agen monitoring eksternal, kualitas log menjadi alat diagnostik utama:

1. **Korelasi Request Wajib:** setiap request menerima atau meneruskan `X-Request-ID` dan menyertakannya pada setiap baris log JSON (`slog`/`pino`) selama siklus request dan background job.
2. **Level Log Disiplin:** gunakan `INFO` untuk siklus startup/shutdown dan event bisnis penting, `WARN` untuk error klien berulang/fallback/rate limit, dan `ERROR` hanya untuk kegagalan sistem internal yang memerlukan tindakan.
3. **Pantau Latency & Slow Query:** catat `latency_ms` pada log setiap request HTTP dan log peringatan bila query DB melewati ambang lambat (mis. > 500ms).

<!-- checklist -->
- [ ] Setiap log request dan error menyertakan `request_id` dan `latency_ms` dalam format JSON terstruktur
- [ ] Level `ERROR` hanya digunakan untuk kegagalan internal nyata agar log tidak tenggelam oleh noise 4xx

<!-- target: ops -->
## Operasional Log & Kesehatan (Tanpa Monitoring Eksternal)

1. **Retensi & Rotasi Log Docker:** wajib mengatur driver logging Docker (`json-file` dengan `max-size: "10m"`, `max-file: "5"`) di `docker-compose.prod.yml` agar log tidak menghabiskan disk VPS.
2. **Uptime Check Eksternal Minimal:** pasang minimal 1 pemeriksaan uptime sederhana ke endpoint publik (atau `/healthz` melalui jalur aman) agar downtime server terdeteksi cepat.

<!-- checklist -->
- [ ] Log rotation Docker (`max-size` dan `max-file`) aktif di seluruh container produksi
- [ ] Pemeriksaan kesehatan container (`HEALTHCHECK`) dan akses inspeksi log terverifikasi di server
