---
id: bridges/realtime/polling
domain: bridge
group: realtime
title: Polling Terkendali
description: Pembaruan status periodik ringan dengan backoff, pause saat tab tidak aktif, dan dukungan ETag/conditional GET
order: 69
conflicts:
  - bridges/realtime/none
---

<!-- target: frontend -->
## Strategi Realtime: Polling Terkendali (Frontend)

1. **Disiplin Interval, Tab Visibility & Stop Condition:**
   - Gunakan `refetchInterval` (TanStack Query) atau timer terkelola dengan **stop condition tegas** (berhenti otomatis saat status mencapai state terminal seperti `paid`, `completed`, `failed`, atau saat komponen di-unmount).
   - **Wajib jeda saat tab tersembunyi** (`refetchIntervalInBackground: false` / `document.visibilityState === "hidden"`) dan terapkan jitter/backoff bila server mengembalikan error `5xx` atau `429`.
   - Dilarang menaruh interval < 3 detik pada endpoint berat yang melakukan agregasi DB besar.

<!-- checklist -->
- [ ] Polling otomatis berhenti saat mencapai status terminal atau saat komponen di-unmount
- [ ] Polling dijeda ketika tab browser tidak aktif dan menerapkan backoff saat terjadi `429`/`5xx`

<!-- target: backend -->
## Strategi Realtime: Polling Terkendali (Backend)

1. **Endpoint Status Ringan & Conditional GET:**
   - Buat endpoint status khusus yang ramping (hanya membaca kolom status minimal via PK index, bukan memuat seluruh objek besar berulang kali).
   - Dukung `ETag` / `If-None-Match` (`304 Not Modified`) atau header `Cache-Control` singkat + rate limit wajar agar beban CPU dan bandwidth tetap rendah.

<!-- checklist -->
- [ ] Endpoint polling hanya mengambil field minimal berindeks dan mendukung `304 Not Modified` atau rate limit yang wajar
