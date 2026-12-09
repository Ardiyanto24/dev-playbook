---
id: frontend/state/global-store
domain: frontend
group: state
title: Client State Global (Zustand / Redux Toolkit)
description: Pengelolaan client UI state lintas-komponen yang terisolasi dari server state, bebas kebocoran antar-request SSR, dan bebas token rahasia
order: 48
requires:
  - fe:react
---

## Client State Global: Zustand / Redux Toolkit

1. **Batas Tegas Client State vs Server State:**
   - Gunakan store global (`Zustand` atau `Redux Toolkit`) **hanya untuk client UI state lintas-komponen** yang benar-benar persisten/bersama (mis. status sidebar/drawer, preferensi tampilan lokal, keranjang/draft multi-langkah interaktif, state ruang kerja real-time).
   - **Dilarang** menyalin data hasil fetch API (daftar entitas, profil server, hasil pencarian) ke store global bila sudah dikelola oleh RSC atau TanStack Query.
   - **Dilarang** menyimpan token sesi rahasia atau data sensitif di `persist` middleware (`localStorage`).
2. **Selector Atomik & Keamanan SSR:**
   - Selalu gunakan selector spesifik (`useWorkspaceStore((s) => s.activePanel)`) agar komponen tidak re-render setiap kali slice lain berubah.
   - Pada aplikasi SSR (Next.js), jangan pernah memakai singleton store global di sisi server yang terisi data per-user (rawan kebocoran state lintas-request); buat store di Client Provider atau reset bersih saat logout.

<!-- checklist -->
- [ ] Store global hanya menyimpan client UI state lintas-komponen (tidak menduplikasi server state dan tidak menyimpan token sesi)
- [ ] Komponen membaca store melalui selector spesifik dan state dibersihkan/di-reset saat logout tanpa kebocoran antar-request SSR
