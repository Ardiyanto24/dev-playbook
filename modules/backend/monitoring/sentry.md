---
id: backend/monitoring/sentry
domain: backend
group: monitoring
title: Sentry (Error Tracking)
description: Pelacakan error produksi dan stack trace terpusat memakai Sentry dengan scrub data sensitif
order: 81
conflicts:
  - backend/monitoring/none
  - backend/monitoring/metrics-stack
---

<!-- target: backend -->
## Observabilitas Backend: Sentry Error Tracking

1. **Inisialisasi & Shutdown Aman:**
   - Inisialisasi SDK Sentry di startup (`cmd/api`, `cmd/worker`, atau `main.ts`) menggunakan `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, dan `SENTRY_RELEASE` (versi SemVer). Jika `SENTRY_DSN` kosong di lokal/test, biarkan nonaktif secara bersih tanpa gagal startup.
   - Panggil `sentry.Flush(...)` di blok graceful shutdown agar error terakhir terkirim sebelum proses berhenti.
2. **Filtering & Scrubbing PII Wajib:**
   - Pasang hook `BeforeSend` untuk menghapus header `Authorization`, `Cookie`, token, password, dan field PII sensitif sebelum event dikirim ke Sentry.
   - Hanya kirim error 5xx, panic recovery, dan kegagalan worker permanen ke Sentry; jangan membanjiri kuota dengan error validasi 400/401/404 biasa.
   - Lampirkan tag `request_id` pada scope Sentry agar mudah dikorelasikan dengan structured log server.

<!-- checklist -->
- [ ] SDK Sentry memasang `BeforeSend` scrubbing rahasia/PII, menyertakan `request_id` + release version, dan memanggil `Flush` saat shutdown
- [ ] Error klien 4xx normal tidak dikirim ke Sentry (hanya 5xx, panic, dan kegagalan worker kritis)

<!-- target: ops -->
## Operasional Sentry di Produksi

1. **Konfigurasi Variabel:** daftarkan `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, dan `SENTRY_RELEASE` di `.env.example` serta simpan nilai produksi di manajemen secret.
2. **Notifikasi Alert:** aktifkan alert Sentry untuk isu baru (*new issue*) dan lonjakan error 5xx di environment `production` menuju kanal tim (email/Slack/Telegram).

<!-- checklist -->
- [ ] `SENTRY_DSN` dan `SENTRY_ENVIRONMENT` terdaftar di `.env.example` serta dikonfigurasi terpisah antara staging dan produksi
- [ ] Alert error produksi di Sentry telah diarahkan ke kanal notifikasi tim
