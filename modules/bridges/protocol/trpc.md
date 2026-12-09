---
id: bridges/protocol/trpc
domain: bridge
group: protocol
title: tRPC (End-to-End TypeScript RPC)
description: Kontrak API end-to-end type-safe penuh di monorepo TypeScript tanpa codegen manual, khusus backend Node.js
order: 58
requires:
  - lang:node
conflicts:
  - bridges/protocol/rest-code-first
  - bridges/protocol/rest-contract-first
  - bridges/protocol/graphql
  - bridges/protocol/grpc-connect
---

<!-- target: frontend -->
## Protokol API: tRPC di Frontend

1. **Type-Only Import `AppRouter`:**
   - Frontend hanya mengimpor **`import type { AppRouter } from ...`** dari backend/shared contract; **dilarang keras** mengimpor kode runtime server (service, ORM, env server) ke bundle klien.
   - Gunakan integrasi resmi `@trpc/react-query` / `@trpc/tanstack-react-query` dengan `httpBatchLink` (atau `httpLink` bila perlu isolasi latensi endpoint lambat) dan `superjson` bila bertukar `Date`/`BigInt`.
   - Petakan `TRPCClientError` berdasarkan `error.data.code` (`UNAUTHORIZED`, `FORBIDDEN`, `BAD_REQUEST`, `CONFLICT`) ke pesan ramah pengguna tanpa menampilkan pesan internal server.

<!-- checklist -->
- [ ] Frontend hanya melakukan `import type { AppRouter }` tanpa pernah menyeret modul runtime backend ke bundle browser
- [ ] Error `TRPCClientError` dipetakan berdasarkan kode error terstruktur tanpa menampilkan detail internal

<!-- target: backend -->
## Protokol API: tRPC di Backend (Node.js)

1. **Procedure Bertingkat & Validasi Zod:**
   - Definisikan prosedur dasar yang tegas di `trpc.ts`: `publicProcedure`, `protectedProcedure` (wajib sesi tervalidasi di context), dan `roleProcedure(role)` untuk RBAC.
   - Setiap procedure yang menerima input **wajib** mendeklarasikan `.input(zodSchema)` dan tidak pernah mengakses `rawInput` tanpa validasi.
   - Pecah router per modul domain (`authRouter`, `ordersRouter`, `billingRouter`) lalu gabungkan di `appRouter`; setiap handler procedure tetap tipis dan mendelegasikan bisnis ke service layer.
2. **Error Formatter Aman:**
   - Gunakan `errorFormatter` untuk menyertakan kode error stabil, `request_id`, dan detail validasi Zod terstruktur, sambil menyembunyikan stack trace dan raw DB error pada kode `INTERNAL_SERVER_ERROR`.

<!-- checklist -->
- [ ] Semua procedure memakai `publicProcedure`/`protectedProcedure` yang tepat dan memvalidasi input melalui skema Zod
- [ ] Router dipecah per modul domain, tetap tipis, dan `errorFormatter` menyembunyikan stack trace pada error internal
