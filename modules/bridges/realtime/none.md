---
id: bridges/realtime/none
domain: bridge
group: realtime
title: Tanpa Realtime (Request-Response Standar)
description: Komunikasi penuh request-response tanpa koneksi persisten SSE/WebSocket maupun polling otomatis
order: 68
conflicts:
  - bridges/realtime/polling
  - bridges/realtime/sse
  - bridges/realtime/websocket
---

<!-- target: frontend -->
## Strategi Realtime: Request-Response Standar

- Pembaruan data dilakukan lewat navigasi, aksi pengguna eksplisit, atau invalidasi query setelah mutasi; jangan menambahkan `setInterval` polling tersembunyi tanpa alasan jelas agar tidak membebani baterai klien dan server.

<!-- checklist -->
- [ ] Tidak ada `setInterval` polling atau koneksi persisten tersembunyi pada halaman normal

<!-- target: backend -->
## Strategi Realtime: Request-Response Standar (Backend)

- Pertahankan HTTP timeout singkat standar tanpa membuka koneksi long-lived (SSE/WebSocket) sehingga kapasitas goroutine/event-loop dan reverse proxy tetap sederhana dan mudah diskalakan.

<!-- checklist -->
- [ ] Seluruh endpoint backend beroperasi request-response singkat sesuai HTTP timeout standar
