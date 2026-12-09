---
id: backend/pattern/clean-architecture
domain: backend
group: pattern
title: Clean Architecture (Domain / Usecase / Adapter)
description: Pola arsitektur dengan dependency inversion ketat (domain inti bebas infrastruktur, port interface dimiliki lapisan dalam, adapter di lapisan luar)
order: 41
conflicts:
  - backend/pattern/three-layer
---

## Pola Kode Internal: Clean Architecture (Dependency Inversion)

Aturan ketergantungan **selalu mengarah ke dalam** menuju domain bisnis inti:

```text
internal/{module}/ (atau src/modules/{module}/)
├── domain/                  # Entitas bisnis, value objects, invariant, sentinel errors (ZERO dependency eksternal)
├── usecase/                 # Alur aplikasi & interface port (Repository, PaymentGateway, Mailer, Clock)
├── adapter/
│   ├── http/                # Handler/Controller HTTP & DTO mapper (transport -> usecase)
│   ├── persistence/         # Implementasi Repository (sqlc / Prisma / ORM -> domain entities)
│   └── external/            # Implementasi port klien pihak ketiga (storage, mail, payment)
└── module.go (atau *.module.ts)  # Composition root wiring adapter -> usecase -> handler
```

**Aturan ketergantungan wajib:**
1. **`domain/` 100% Murni:**
   - Hanya berisi entitas, value objects (mis. `Money`, `Email`), aturan invariant bisnis, dan error domain.
   - **Dilarang keras** memuat tag ORM (`gorm:"..."`), tipe driver SQL (`pgtype`), tipe framework HTTP, atau pustaka eksternal.
2. **`usecase/` Mendefinisikan Port (Interface):**
   - Interface dependensi (`OrderRepository`, `UnitOfWork`, `Clock`) dideklarasikan di sisi konsumen (`usecase/`), bukan di sisi implementasi (`adapter/`), dan dijaga tetap ramping (prinsip *interface segregation*).
   - Transaksi lintas repository diatur lewat abstraksi `UnitOfWork` / `TxManager` yang menerima callback `func(ctx context.Context) error` tanpa membocorkan tipe `*pgx.Tx` atau `PrismaClient` ke usecase.
3. **`adapter/` Menerjemahkan Batas Luar:**
   - Adapter HTTP memetakan JSON DTO ke command/input usecase dan menerjemahkan domain error ke `application/problem+json`.
   - Adapter persistence memetakan baris DB/model ORM ke entitas `domain/` sehingga perubahan skema DB tidak merembet ke aturan bisnis.

<!-- checklist -->
- [ ] Paket `domain/` bebas total dari dependensi framework HTTP, driver SQL, dan tag ORM
- [ ] Interface port didefinisikan di `usecase/` dan transaksi dikelola tanpa membocorkan tipe driver DB ke lapisan usecase
- [ ] Seluruh pemetaan DTO HTTP <-> domain dan model DB <-> domain terisolasi di lapisan `adapter/`
- [ ] Unit test `domain/` dan `usecase/` berjalan murni tanpa menyalakan server HTTP atau database
