---
id: backend/topology/modular-monolith
domain: backend
group: topology
title: Modular Monolith
description: Satu deployable backend (plus worker opsional) yang dipecah tegas per modul domain dengan batas enkapsulasi ketat
order: 31
conflicts:
  - backend/topology/monolith-layered
  - backend/topology/microservices
---

## Topologi Backend: Modular Monolith

Aplikasi dibangun sebagai satu basis kode dengan isolasi tegas per modul domain bisnis, bukan dicampur per lapisan global:

```text
backend/
├── cmd/                         # (Go: cmd/api, cmd/worker) atau src/main.ts (Node)
├── internal/                    # (Go) atau src/modules/ + src/platform/ (Node)
│   ├── platform/                # Infrastruktur lintas modul (BUKAN logika bisnis):
│   │   ├── config/              # validasi env fail-fast
│   │   ├── logging/             # structured JSON logger + redaksi
│   │   ├── db/                  # pool/client database
│   │   ├── http/                # server, middleware global, problem+json
│   │   ├── crypto/              # hashing password, token hash, enkripsi
│   │   └── storage/             # klien object storage (presigned URL)
│   ├── auth/                    # Modul domain: api.go / auth.module.ts + handler/service/repository
│   ├── billing/                 # Modul domain terisolasi
│   └── catalog/                 # Modul domain terisolasi
```

**Aturan batas modul (wajib ditegakkan):**
1. **Kepemilikan Data Tunggal:** setiap modul domain memiliki tabel/skemanya sendiri. Modul lain **dilarang keras** mengimpor repository/store internal milik modul lain atau menulis langsung ke tabel modul lain.
2. **Pintu Masuk Publik Modul:** komunikasi lintas modul dilakukan hanya melalui interface/facade publik modul (`api.go` / `module.go` di Go atau exported service di NestJS) yang di-inject saat wiring di `main` / root module.
3. **Bebas Circular Import:** jika Modul A dan Modul B saling memanggil, ekstrak event asinkron (via job queue) atau pindahkan orkestrasi ke service koordinator; dilarang menciptakan siklus dependensi antar modul.
4. **`platform/` Bebas Logika Bisnis:** folder `platform/` hanya berisi infrastruktur generik dan dilarang mengimpor modul domain bisnis mana pun.

<!-- checklist -->
- [ ] Setiap modul domain mengisolasi repository/store internalnya dan tidak diimpor langsung oleh modul lain
- [ ] Komunikasi lintas modul hanya melalui kontrak publik modul (constructor/DI injection) tanpa circular import
- [ ] Folder `platform/` hanya berisi infrastruktur lintas modul dan tidak mengimpor modul domain bisnis
