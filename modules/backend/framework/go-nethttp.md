---
id: backend/framework/go-nethttp
domain: backend
group: framework
title: Go net/http (Standard Library 1.22+)
description: HTTP layer murni tanpa framework eksternal memakai Go 1.22+ ServeMux routing (method + path parameter) dan middleware komposabel
order: 23
provides:
  - lang:go
conflicts:
  - backend/framework/go-echo
  - backend/framework/go-chi
  - backend/framework/go-gin
  - backend/framework/node-nestjs
---

## Framework Backend: Go `net/http` (Stdlib 1.22+)

Gunakan `net/http` standar Go 1.22+ untuk layanan backend dengan dependensi eksternal minimum dan umur panjang:

1. **Routing `http.ServeMux` (Go 1.22+):**
   - Daftarkan rute dengan pola method + path parameter eksplisit (`mux.HandleFunc("GET /v1/orders/{id}", h.GetOrder)`), baca parameter melalui `r.PathValue("id")`, dan pisahkan sub-router lewat `http.StripPrefix` bila diperlukan.
   - Rakit rantai middleware memakai fungsi komposabel standar `func(http.Handler) http.Handler` dengan urutan tegas: `RequestID` -> `StructuredLogger` (`log/slog`) -> `Recover` -> `BodyLimit` (`http.MaxBytesReader`) -> `RateLimit` -> `Auth`.
2. **Helper JSON & Error Terpusat:**
   - Sediakan paket internal `internal/platform/httpx` berisi `DecodeJSON(w, r, &dst)` (dengan `dec.DisallowUnknownFields()` + `http.MaxBytesReader`) dan `WriteProblem(w, r, err)` untuk menulis respons `application/problem+json` secara konsisten.
   - Jangan menulis `http.Error` teks mentah di handler bisnis; kembalikan error dari fungsi handler ber-tanda tangan `func(w http.ResponseWriter, r *http.Request) error` yang dibungkus adapter sentral.
3. **Konfigurasi Server & Isolasi Lapisan:**
   - Setel `ReadHeaderTimeout`, `ReadTimeout`, `WriteTimeout`, dan `IdleTimeout` pada `&http.Server{}` serta tangani `SIGTERM` memakai `srv.Shutdown(ctx)`.
   - Service dan repository dilarang menerima `http.ResponseWriter` atau `*http.Request`; teruskan hanya `r.Context()` dan struct DTO Go.

<!-- checklist -->
- [ ] Seluruh rute memakai pola method + path parameter Go 1.22+ (`r.PathValue`) dengan rantai middleware komposabel
- [ ] Decode JSON memakai `http.MaxBytesReader` + `DisallowUnknownFields` dan seluruh error dipetakan ke `application/problem+json`
- [ ] Service dan repository bebas dari tipe `net/http` dan selalu menerima `r.Context()` dari handler
- [ ] `http.Server` mengonfigurasi timeout eksplisit dan graceful shutdown via `srv.Shutdown(ctx)`
