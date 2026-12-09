---
id: bridges/realtime/sse
domain: bridge
group: realtime
title: SSE (Server-Sent Events)
description: Streaming event satu arah server-ke-klien memakai SSE dengan Last-Event-ID, reconnect backoff, heartbeat, dan non-buffering proxy
order: 70
conflicts:
  - bridges/realtime/none
---

<!-- target: frontend -->
## Strategi Realtime: Server-Sent Events (Frontend)

1. **Reconnect Backoff & Lifecycle Bersih:**
   - Bungkus koneksi SSE (`EventSource` atau `fetch` streaming bila perlu header auth khusus) di hook terpusat yang menutup stream saat unmount (`AbortController` / `es.close()`).
   - Terapkan *exponential backoff + jitter* saat koneksi terputus, jeda/batasi koneksi ganda lintas tab bila perlu, dan kirim `Last-Event-ID` untuk melanjutkan event tanpa kehilangan pesan.
   - Jangan menyisipkan token autentikasi di query string URL (`?token=...`); gunakan cookie `HttpOnly` same-origin/BFF atau `fetch` streaming dengan header `Authorization`.

<!-- checklist -->
- [ ] Koneksi SSE ditutup bersih saat unmount, mendukung `Last-Event-ID`, dan memakai reconnect backoff + jitter
- [ ] Autentikasi SSE tidak pernah menaruh token rahasia pada query string URL

<!-- target: backend -->
## Strategi Realtime: Server-Sent Events (Backend)

1. **Header SSE, Heartbeat & Pembersihan Koneksi:**
   - Setel header wajib: `Content-Type: text/event-stream`, `Cache-Control: no-cache, no-transform`, `Connection: keep-alive`, dan `X-Accel-Buffering: no`.
   - Kirim komentar heartbeat (`: ping\n\n`) tiap 15–30 detik untuk mencegah idle disconnect proxy dan mendeteksi klien yang sudah mati segera.
   - Selalu dengarkan `r.Context().Done()` (Go) / event `close` (Node) untuk melepas subscriber/channel serta membatasi jumlah stream paralel per user/IP.
   - **Jangan** menahan koneksi DB pool selama stream SSE terbuka; ambil/lepas koneksi DB singkat per event atau gunakan pub/sub internal/Redis.

<!-- checklist -->
- [ ] Endpoint SSE mengirim header `text/event-stream`, `no-cache`, `X-Accel-Buffering: no`, dan heartbeat berkala
- [ ] Subscriber dilepas otomatis saat `context.Done()`/`close` dan stream tidak pernah menahan koneksi DB pool secara permanen

<!-- target: ops -->
## Konfigurasi Proxy untuk SSE

- Matikan response buffering pada jalur SSE di reverse proxy (`proxy_buffering off;` dan hormati `X-Accel-Buffering: no` di Nginx; `flush_interval -1` di Caddy).
- Perpanjang `proxy_read_timeout` khusus untuk lokasi path SSE (mis. `3600s`) sambil mempertahankan timeout singkat pada endpoint REST biasa agar koneksi SSE tidak terputus setiap 60 detik.

<!-- checklist -->
- [ ] Reverse proxy menonaktifkan response buffering (`X-Accel-Buffering: no` / `proxy_buffering off` / `flush_interval -1`) dan memperpanjang idle read timeout khusus path SSE
