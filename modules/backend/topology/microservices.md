---
id: backend/topology/microservices
domain: backend
group: topology
title: Microservices
description: Pemecahan backend menjadi beberapa layanan independen dengan batas data sendiri, kontrak antar-service eksplisit, dan distributed timeout/tracing
order: 32
conflicts:
  - backend/topology/monolith-layered
  - backend/topology/modular-monolith
---

## Topologi Backend: Microservices

Setiap layanan dikelola sebagai unit deployable independen di dalam monorepo (`backend/services/<service>/`):

```text
backend/
├── services/
│   ├── auth-service/          # Own DB / schema, own Dockerfile, own tests
│   ├── catalog-service/
│   └── billing-service/
└── pkg/ (atau shared/)        # HANYA utilitas teknis murni (logging, tracing, error types) — BUKAN logika bisnis
```

**Aturan non-negotiable Microservices:**
1. **Database-per-Service (Larangan Shared DB Write):**
   - Setiap service memiliki database (atau skema terisolasi penuh dengan kredensial role sendiri) dan **dilarang keras** membaca atau menulis langsung ke tabel milik service lain.
   - Integrasi data lintas service hanya melalui **kontrak API versi eksplisit** (OpenAPI / Protobuf di `contracts/`) atau event/job asinkron.
2. **Ketahanan Komunikasi Antar-Service (Timeouts, Retries, Idempotency):**
   - Setiap panggilan jaringan keluar ke service lain **wajib** membawa `context` dengan timeout ketat (tanpa default tak terbatas), retry backoff terbatas **hanya untuk operasi idempoten**, serta circuit breaker / graceful fallback bila dependensi tidak kritis.
   - Seluruh operasi tulis lintas service yang berpotensi retry wajib membawa `Idempotency-Key` dan mengandalkan pola *transactional outbox* untuk menjaga konsistensi eventual.
3. **Propagasi Korelasi & Distributed Tracing:**
   - Setiap service wajib meneruskan header `X-Request-ID` dan `traceparent` (W3C Trace Context / OpenTelemetry) pada seluruh panggilan HTTP/gRPC keluar dan metadata pesan antrean agar alur lintas service dapat ditelusuri ujung-ke-ujung.
   - Kontrak antar-service wajib *backward-compatible* agar setiap service dapat di-deploy secara independen tanpa *lockstep deployment*.

<!-- checklist -->
- [ ] Setiap service memiliki batas data independen tanpa query langsung ke tabel service lain
- [ ] Semua panggilan antar-service menggunakan timeout eksplisit, idempotensi, dan kontrak versi backward-compatible di `contracts/`
- [ ] Header `X-Request-ID` dan `traceparent` diteruskan pada seluruh komunikasi sinkron dan asinkron antar-service
- [ ] Setiap service dapat dibangun, diuji, dan di-deploy independen lewat Dockerfile dan workflow CI path-based masing-masing
