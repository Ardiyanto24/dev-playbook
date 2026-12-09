---
id: backend/topology/monolith-layered
domain: backend
group: topology
title: Monolith Klasik (By-Layer)
description: Struktur satu aplikasi backend yang dikelompokkan berdasarkan lapisan teknis (handler, service, repository) untuk proyek ringan/MVP
order: 30
conflicts:
  - backend/topology/modular-monolith
  - backend/topology/microservices
---

## Topologi Backend: Monolith Klasik (By-Layer)

Cocok untuk MVP atau layanan berskala kecil-menengah dengan jumlah domain terbatas (<= 5 entitas utama):

```text
backend/
├── cmd/api/main.go            # (Go) atau src/main.ts (Node)
├── internal/                  # (Go) atau src/ (Node)
│   ├── config/                # pembaca & validator env fail-fast
│   ├── handler/               # (atau controllers/) per resource: users.go, orders.go
│   ├── service/               # aturan bisnis per resource: users.go, orders.go
│   ├── repository/            # akses data per resource: users.go, orders.go
│   ├── model/                 # entitas & DTO internal
│   └── middleware/            # auth, logging, request-id, rate-limit
```

**Aturan disiplin topologi:**
1. **Satu file per resource di tiap lapisan** (`handler/orders.*`, `service/orders.*`, `repository/orders.*`) agar navigasi tetap cepat dan file tidak membengkak melebihi ~300–400 baris.
2. **Arah dependensi satu arah:** `handler -> service -> repository`. Dilarang keras `repository` mengimpor `service`, atau `service` mengimpor `handler`.
3. **Pemicu migrasi ke Modular Monolith:** jika jumlah resource melampaui ~6–8 domain dan file antar fitur mulai saling silang, refactor ke folder per modul domain (`modular-monolith`) sebelum kompleksitas memburuk.

<!-- checklist -->
- [ ] Kode dikelompokkan rapi berdasarkan lapisan (`handler`/`controller`, `service`, `repository`, `config`, `middleware`) dengan arah dependensi satu arah
- [ ] Setiap resource dipisah ke file tersendiri tanpa menggabungkan seluruh endpoint dalam satu file monolitik besar
- [ ] Tidak ada impor balik dari `repository` ke `service` maupun dari `service` ke `handler`
