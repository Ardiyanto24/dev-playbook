---
id: backend/framework/go-gin
domain: backend
group: framework
title: Go + Gin
description: HTTP layer performa tinggi berbasis Gin dengan mode produksi eksplisit, trusted proxies ketat, dan isolasi penuh dari service layer
order: 24
provides:
  - lang:go
conflicts:
  - backend/framework/go-echo
  - backend/framework/go-chi
  - backend/framework/go-nethttp
  - backend/framework/node-nestjs
---

## Framework Backend: Go + Gin

Gunakan **Gin** hanya pada lapisan transport HTTP (`internal/platform/http` dan `handler.go`):

1. **Setup Produksi Ketat (`gin.New()`):**
   - **Dilarang** memakai `gin.Default()` di produksi; gunakan `gin.New()` dengan `gin.SetMode(gin.ReleaseMode)` dan pasang middleware terstruktur sendiri (`RequestID`, `slog` JSON logger, custom panic recovery yang mengembalikan `application/problem+json`, dan pembatas ukuran body `http.MaxBytesReader`).
   - Konfigurasikan **`r.SetTrustedProxies(...)`** secara eksplisit hanya ke subnet/IP reverse proxy atau BFF (jangan membiarkan default mempercayai semua proxy agar `c.ClientIP()` tidak bisa dipalsukan).
2. **Validasi & Error Mapping Terpusat:**
   - Gunakan `c.ShouldBindJSON` / `c.ShouldBindUri` (bukan `MustBind*` yang langsung mengintervensi status HTTP) dan petakan `validator.ValidationErrors` serta domain error melalui satu middleware/helper ke `application/problem+json`.
3. **Batas Lapisan Ketat:**
   - Paket `service` dan `repository` **dilarang keras** mengimpor `github.com/gin-gonic/gin`. Handler wajib mengekstrak `c.Request.Context()` dan meneruskannya ke lapisan di bawahnya (bukan meneruskan `*gin.Context`).

<!-- checklist -->
- [ ] Router memakai `gin.New()` dalam `ReleaseMode` dengan `SetTrustedProxies` eksplisit dan logger JSON terstruktur
- [ ] Binding memakai `ShouldBind*` dengan batas body request dan error dipetakan terpusat ke `application/problem+json`
- [ ] Paket `service` dan `repository` tidak mengimpor `gin` dan hanya menerima `c.Request.Context()`
