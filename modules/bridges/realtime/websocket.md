---
id: bridges/realtime/websocket
domain: bridge
group: realtime
title: WebSocket (Bidirectional Realtime)
description: Komunikasi dua arah berlatensi rendah memakai WebSocket dengan autentikasi handshake aman, ping/pong heartbeat, backpressure, dan konfigurasi proxy Upgrade
order: 71
conflicts:
  - bridges/realtime/none
---

<!-- target: frontend -->
## Strategi Realtime: WebSocket (Frontend)

1. **State Mesin Koneksi & Reconnect Aman:**
   - Kelola koneksi WebSocket di satu client manager (`src/lib/realtime/ws.ts`) dengan state eksplisit (`connecting`, `open`, `reconnecting`, `closed`), *exponential backoff + jitter*, dan batas percobaan ulang.
   - Validasi setiap frame JSON masuk dengan skema tipe/Zod sebelum mengubah state UI; abaikan/log pesan tak dikenal tanpa crash.
   - Selalu panggil sinkronisasi state (re-fetch snapshot atau resync berdasarkan sequence/timestamp) setelah reconnect berhasil agar tidak ada pesan terlewat selama offline.
   - Jangan menaruh token sesi permanen di query URL WebSocket; gunakan cookie `HttpOnly` same-origin atau tukar **short-lived one-time WS ticket** lewat endpoint HTTP terautentikasi sebelum handshake.

<!-- checklist -->
- [ ] WebSocket manager menerapkan reconnect backoff + jitter, cleanup saat unmount, dan resync state setelah terhubung kembali
- [ ] Handshake tidak menaruh session token permanen di URL (memakai cookie `HttpOnly` atau one-time ticket berumur pendek)

<!-- target: backend -->
## Strategi Realtime: WebSocket (Backend)

1. **Keamanan Handshake & Validasi Origin:**
   - Verifikasi header **`Origin`** pada saat HTTP Upgrade terhadap allowlist origin sah (mencegah *Cross-Site WebSocket Hijacking* / CSWSH) dan validasi autentikasi sebelum meng-upgrade koneksi.
   - Verifikasi ulang otorisasi saat subscribe ke room/channel tertentu (jangan biarkan user A berlangganan channel privat milik user B).
2. **Heartbeat, Batas Pesan & Backpressure:**
   - Tetapkan batas ukuran frame maksimum (`SetReadLimit`), read/write deadline, serta ping/pong heartbeat berkala untuk menutup koneksi mati (*zombie connections*).
   - Gunakan buffer pengiriman terbatas per klien: jika konsumen lambat (*slow consumer*) dan buffer penuh, putus koneksi klien secara terkendali agar memori server tidak habis.
   - Saat graceful shutdown (`SIGTERM`), kirim close frame (`1001 Going Away`) ke klien aktif agar mereka segera reconnect ke instance baru.

<!-- checklist -->
- [ ] Handshake WebSocket memverifikasi header `Origin` allowlist, autentikasi, serta otorisasi per channel/room
- [ ] Server menerapkan `ReadLimit`, ping/pong heartbeat, proteksi slow consumer (bounded send buffer), dan close frame saat `SIGTERM`

<!-- target: ops -->
## Konfigurasi Reverse Proxy untuk WebSocket

- Pada blok lokasi WebSocket di Nginx, wajib menyertakan upgrade header dan timeout panjang:
  ```nginx
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 3600s;
  proxy_send_timeout 3600s;
  ```
- Pada Caddy, WebSocket upgrade didukung otomatis; pastikan idle timeout dan batas koneksi file descriptor (`ulimit -n`) container memadai untuk jumlah koneksi simultan yang ditargetkan.
- Jika backend diskalakan lebih dari 1 instance, wajib memakai pub/sub bersama (mis. Redis/Valkey PubSub) untuk broadcast lintas instance.

<!-- checklist -->
- [ ] Reverse proxy meneruskan header `Upgrade` + `Connection "upgrade"` dan mengonfigurasi idle timeout khusus jalur WebSocket
- [ ] Batas koneksi/FD dan strategi pub/sub lintas-instance terdokumentasi bila menjalankan lebih dari 1 replika backend
