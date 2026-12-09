---
id: backend/framework/go-chi
domain: backend
group: framework
title: Go + Chi
description: Router HTTP ringan dan idiomatik berbasis net/http standar dengan go-chi/chi
order: 21
provides:
  - lang:go
conflicts:
  - backend/framework/go-echo
  - backend/framework/go-nethttp
  - backend/framework/go-gin
  - backend/framework/node-nestjs
---

## Framework Backend: Go + Chi (`net/http`)

Gunakan **`github.com/go-chi/chi/v5`** di atas `net/http` standar untuk API Go yang ringan, eksplisit, dan minim abstraksi:

1. **Struktur Routing & Middleware:**
   - Rakit router utama di `internal/platform/http/router.go` menggunakan `chi.NewRouter()`.
   - Pasang middleware inti secara berurutan: `middleware.RequestID`, custom `slog` logger, `middleware.Recoverer`, pembatas ukuran body (`http.MaxBytesReader`), dan timeout context per request.
   - Kelompokkan rute berdasarkan versi (`/v1`) dan tingkat otorisasi menggunakan `r.Route(...)` serta `r.Group(...)` agar middleware auth/RBAC tidak bocor ke endpoint publik.
2. **Helper JSON & Error Terpusat:**
   - Sediakan helper internal `httpx.DecodeJSON(r, &dst)` (dengan `DisallowUnknownFields()` untuk menolak field liar) dan `httpx.WriteProblem(w, r, err)` untuk menulis respons `application/problem+json` secara konsisten.
   - Jangan memanggil `http.Error` mentah di handler bisnis; kembalikan sentinel/typed error ke wrapper handler agar mapping HTTP status seragam.
3. **Batas Lapisan & Context:**
   - Handler hanya menerima `http.ResponseWriter` dan `*http.Request`, membaca parameter lewat `chi.URLParam(r, "id")`, memvalidasi input, lalu meneruskan `r.Context()` ke service.
   - Service dan repository dilarang menerima `*http.Request` atau `http.ResponseWriter`.

<!-- checklist -->
- [ ] Router Chi memisahkan rute publik dan terproteksi lewat `r.Group`/`r.Route` serta membatasi body dengan `http.MaxBytesReader`
- [ ] Decode JSON menggunakan helper terpusat dengan penolakan field tidak dikenal dan error dipetakan ke `application/problem+json`
- [ ] Service dan repository murni menerima `context.Context` dan DTO Go, tanpa dependensi ke `chi` atau `http.ResponseWriter`
- [ ] `r.Context()` selalu diteruskan hingga query database dan panggilan HTTP keluar
