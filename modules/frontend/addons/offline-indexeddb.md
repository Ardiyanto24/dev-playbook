---
id: frontend/addons/offline-indexeddb
domain: frontend
group: addons
title: Offline Resilience (Antrean IndexedDB)
description: Penyimpanan draft/mutasi lokal tahan putus jaringan memakai IndexedDB dengan sequence/idempotensi dan flush otomatis saat pulih atau pagehide
order: 87
---

## Add-on Frontend: Offline Resilience (Antrean IndexedDB)

1. **Antrean Mutasi Persisten & Idempoten:**
   - Gunakan **IndexedDB** (bukan `localStorage` yang sinkron dan terbatas ukuran) di satu modul terisolasi (`src/lib/offline/queue.ts`) untuk menyimpan perubahan draft/mutasi pengguna saat koneksi tidak stabil.
   - Setiap item antrean wajib membawa **`idempotency_key`** (atau nomor urut monotonik `seq`) dan `updated_at` agar pengiriman ulang ke server tidak menciptakan duplikasi atau menimpa data yang lebih baru.
   - Jangan pernah menyimpan token sesi, password, atau rahasia autentikasi di dalam IndexedDB.
2. **Sinkronisasi Otomatis & Indikator Status Jelas:**
   - Trigger flush antrean secara teratur dan pada event **`online`**, **`visibilitychange`** (saat tab disembunyikan), serta **`pagehide`** (memakai `fetch(..., { keepalive: true })` atau `navigator.sendBeacon` bila payload kecil dan kompatibel) agar perubahan terakhir tidak hilang saat tab ditutup.
   - Terapkan backoff eksponensial saat server `5xx`/offline dan hentikan retry bila server menolak permanen (`4xx` non-429) sambil memberi umpan balik jelas ke pengguna.
   - Tampilkan indikator status sinkronisasi yang jujur di UI (*Tersimpan di server*, *Menunggu koneksi (N perubahan lokal)*, *Gagal sinkronisasi + tombol Coba Lagi*) dan bersihkan data IndexedDB milik akun lama saat logout.

<!-- checklist -->
- [ ] Antrean offline menggunakan IndexedDB (bebas token sesi) dengan `idempotency_key` atau `seq` monotonik
- [ ] Flush otomatis dipicu saat koneksi `online`, `visibilitychange`, dan `pagehide`, serta UI menampilkan status sinkronisasi yang jelas
- [ ] Data lokal IndexedDB terkait pengguna dibersihkan saat logout dan memiliki pengujian skenario putus-sambung jaringan
