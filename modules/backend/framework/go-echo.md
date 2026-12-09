---
id: backend/framework/go-echo
domain: backend
group: framework
title: Go + Echo
description: HTTP layer tipis berbasis Go dan Echo dengan middleware terstruktur dan isolasi dari domain bisnis
order: 20
provides:
  - lang:go
conflicts:
  - backend/framework/go-chi
  - backend/framework/go-nethttp
  - backend/framework/go-gin
  - backend/framework/node-nestjs
---

## Framework Backend: Go + Echo

Gunakan **Echo** hanya pada lapisan transport HTTP (`internal/platform/http` dan `handler.go`), terisolasi total dari domain bisnis:

1. **Toolchain & Setup Server:**
   - Pin versi Go secara eksplisit di `go.mod` dan `Dockerfile`.
   - Inisialisasi `echo.New()` di `internal/platform/http/server.go` dengan konfigurasi eksplisit: custom `HTTPErrorHandler` yang memetakan domain error ke `application/problem+json`, `IPExtractor` yang hanya mempercayai subnet reverse proxy/BFF, serta `http.Server` dengan `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, dan `IdleTimeout`.
2. **Middleware Global (Urutan Ketat):**
   - `RequestID` -> `StructuredRequestLogger` (`log/slog`) -> `Recover` -> `BodyLimit` -> `SecureHeaders` -> `RateLimit` (per rute sensitif) -> `Auth/RBAC` (per grup rute).
   - Nonaktifkan middleware `Static` pada API murni dan jangan pasang `CORS` jika akses melewati BFF atau reverse proxy same-origin.
3. **Batas Ketat Handler Echo:**
   - `handler.go` hanya melakukan: bind parameter/body, validasi input (`go-playground/validator` atau validator schema), membaca identitas aktor dari `c.Request().Context()`, memanggil service, dan menulis respons HTTP.
   - **Garis merah:** paket `service` dan `repository` **dilarang keras** mengimpor `github.com/labstack/echo/...` agar logika bisnis mudah diuji murni dan tidak terikat ke framework HTTP.
   - Selalu teruskan `c.Request().Context()` ke service dan repository agar pembatalan request klien dan timeout query DB merambat dengan benar.

<!-- checklist -->
- [ ] Paket `service` dan `repository` tidak mengimpor Echo maupun tipe response HTTP
- [ ] Custom `HTTPErrorHandler` Echo memetakan error domain ke `application/problem+json` tanpa membocorkan error internal
- [ ] `IPExtractor`, `BodyLimit`, timeout server, dan `c.Request().Context()` propagation diterapkan di seluruh handler
- [ ] `go vet ./...` dan linter Go berjalan bersih tanpa warning pada lapisan HTTP
