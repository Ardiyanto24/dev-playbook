---
id: bridges/protocol/grpc-connect
domain: bridge
group: protocol
title: gRPC / ConnectRPC (Protobuf + Buf)
description: Kontrak API berbasis Protobuf (.proto) yang dikelola Buf dengan ConnectRPC yang kompatibel langsung dengan browser dan gRPC standar
order: 59
conflicts:
  - bridges/protocol/rest-code-first
  - bridges/protocol/rest-contract-first
  - bridges/protocol/graphql
  - bridges/protocol/trpc
---

<!-- target: frontend -->
## Protokol API: ConnectRPC di Frontend (Browser / SSR)

1. **Klien Tergenerate dari `.proto`:**
   - Gunakan kode TypeScript hasil `buf generate` (`@bufbuild/protobuf` + `@connectrpc/connect-web`) yang diletakkan di folder generated khusus; **dilarang** mengedit file generated secara manual.
   - Konfigurasikan satu `createConnectTransport` terpusat di `src/lib/api/transport.ts` dengan interceptor autentikasi, `X-Request-ID`, dan penerjemahan `ConnectError` (`Code.Unauthenticated`, `Code.PermissionDenied`, `Code.InvalidArgument`, `Code.NotFound`) ke pesan ramah pengguna.

<!-- checklist -->
- [ ] Klien browser memakai transport ConnectRPC terpusat dengan stub hasil `buf generate` tanpa edit manual
- [ ] `ConnectError` dipetakan berdasarkan enum `Code` stabil tanpa membocorkan detail teknis server

<!-- target: backend -->
## Protokol API: gRPC / ConnectRPC di Backend

1. **Sumber Kebenaran `.proto` di `contracts/proto/`:**
   - Simpan definisi di `contracts/proto/<org>/<domain>/v1/*.proto` dengan versioning paket eksplisit (`package app.orders.v1;`).
   - Implementasikan handler ConnectRPC/gRPC sebagai lapisan transport tipis: validasi input (`protovalidate` / validasi eksplisit), baca identitas/izin dari interceptor auth, panggil service, dan petakan domain error ke status code gRPC/Connect (`InvalidArgument`, `NotFound`, `AlreadyExists`, `PermissionDenied`, `Internal`).
   - Dilarang mengembalikan pesan error SQL/internal mentah di `connect.NewError(connect.CodeInternal, ...)`; kirim pesan generik + `request_id` di error detail/header.

<!-- checklist -->
- [ ] Seluruh definisi layanan berada di `contracts/proto/.../v1/*.proto` dengan validasi payload di boundary
- [ ] Handler ConnectRPC/gRPC tetap tipis dan memetakan domain error ke status code standar tanpa membocorkan error internal

<!-- target: git -->
## Verifikasi Protobuf & Buf di CI

- Workflow `.github/workflows/contracts.yml` (trigger `paths: ["contracts/proto/**", "buf.yaml", "buf.gen.yaml"]`) wajib menjalankan:
  - `buf lint` (konsistensi penamaan & struktur proto).
  - `buf breaking --against '.git#branch=main'` (mencegah perubahan wire-breaking seperti mengganti nomor field atau tipe secara ilegal).
  - `buf generate && git diff --exit-code` (memastikan stub server & klien selalu sinkron dengan `.proto`).

<!-- checklist -->
- [ ] CI menjalankan `buf lint`, `buf breaking`, dan verifikasi `buf generate` bebas diff pada setiap perubahan `.proto`
