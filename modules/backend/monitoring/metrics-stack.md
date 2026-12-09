---
id: backend/monitoring/metrics-stack
domain: backend
group: monitoring
title: Metrics Stack (Prometheus + Sentry, opsional OpenTelemetry)
description: Observabilitas produksi penuh dengan metrik Prometheus, pelacakan error Sentry, dan kesiapan tracing OpenTelemetry
order: 82
conflicts:
  - backend/monitoring/none
  - backend/monitoring/sentry
---

<!-- target: backend -->
## Observabilitas Backend: Metrics Stack (Prometheus + Sentry)

1. **Metrik Prometheus Terstandar (RED + Resource):**
   - Ekspos endpoint `/metrics` di **port internal terpisah** (atau hanya dapat diakses dari jaringan privat, **dilarang** terbuka ke internet publik).
   - Instrumentasi minimal: `http_requests_total{method,route,status}`, histogram `http_request_duration_seconds{method,route}` (pakai pola rute seperti `/v1/orders/:id`, **dilarang** memakai path mentah ber-ID agar tidak terjadi ledakan kardinalitas), metrik pool DB (`active_conns`, `idle_conns`, `wait_count`), serta metrik background worker (`jobs_processed_total`, `jobs_failed_total`, `queue_depth`).
2. **Error Tracking Sentry + Tracing Opsional:**
   - Kirim panic, error 5xx, dan kegagalan job ke Sentry dengan scrubbing PII di `BeforeSend`, menyertakan `request_id` dan `release` SemVer.
   - Siapkan propagasi header `traceparent` / `X-Request-ID` agar OpenTelemetry tracing dapat diaktifkan tanpa merombak middleware.

<!-- checklist -->
- [ ] Metrik HTTP memakai template route (bukan raw URL ber-UUID) dan mencakup latensi, status, pool DB, serta worker
- [ ] Endpoint `/metrics` tidak diekspos ke internet publik dan Sentry melakukan scrubbing PII di `BeforeSend`

<!-- target: ops -->
## Operasional Metrics Stack (Prometheus / Grafana / Alerting)

1. **Isolasi Jaringan Observabilitas:**
   - Container Prometheus, Grafana, dan port `/metrics` backend hanya berjalan di internal Docker network atau VPN; dilarang membukanya langsung ke `0.0.0.0` publik tanpa autentikasi dan TLS ketat.
2. **Alert Kritis Produksi:**
   - Siapkan aturan alert minimal untuk: error rate 5xx > 1% selama 5 menit, latensi p95 melampaui SLA, pool DB jenuh (> 85%), antrean worker menumpuk/gagal berulang, dan penggunaan disk VPS > 80%.
3. **Retensi:** tentukan retensi data Prometheus (`--storage.tsdb.retention.time=15d` atau sesuai kapasitas disk) dan log rotation Docker agar penyimpanan tetap terkendali.

<!-- checklist -->
- [ ] Endpoint `/metrics`, Prometheus, dan dashboard Grafana terisolasi di jaringan privat / VPN
- [ ] Alert kritis (5xx rate, p95 latency, DB pool, worker backlog, disk > 80%) dan retensi penyimpanan dikonfigurasi eksplisit
