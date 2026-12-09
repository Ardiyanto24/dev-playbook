---
id: backend/framework/node-nestjs
domain: backend
group: framework
title: Node.js + NestJS (TypeScript)
description: Framework backend TypeScript terstruktur dengan modul DI NestJS, validasi DTO, dan exception filter terpusat
order: 22
provides:
  - lang:node
conflicts:
  - backend/framework/go-echo
  - backend/framework/go-chi
  - backend/framework/go-nethttp
  - backend/framework/go-gin
---

## Framework Backend: Node.js + NestJS (TypeScript)

Gunakan **NestJS** dengan TypeScript `strict: true` dan `pnpm` untuk layanan backend Node.js yang terstruktur ketat:

1. **Konfigurasi Bootstrap & Keamanan Global (`main.ts`):**
   - Aktifkan `app.enableShutdownHooks()` agar container menutup koneksi DB/broker saat menerima `SIGTERM`.
   - Pasang global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` (atau pipe validasi Zod terpusat) agar properti asing selalu ditolak di boundary HTTP.
   - Pasang `helmet` untuk header keamanan dasar, konfigurasi batas ukuran payload JSON eksplisit, dan gunakan logger `nestjs-pino` (JSON terstruktur dengan redaksi field sensitif).
   - Pasang global `ExceptionFilter` yang mengubah `HttpException` maupun error tak terduga menjadi format `application/problem+json` dengan `request_id` dan kode error stabil.
2. **Disiplin Modul & Dependency Injection:**
   - Hindari *circular dependency* antar modul (`forwardRef` dianggap sinyal desain rusak; pecah kontrak bersama atau tarik orkestrasi ke modul pembungkus).
   - Hanya ekspor service publik modul melalui `exports: [...]`; repository internal dan helper privat tidak diekspor lintas modul.
   - Pisahkan konfigurasi env lewat `ConfigModule.forRoot({ isGlobal: true, validate })` menggunakan skema Zod yang gagal cepat (*fail-fast*) saat startup.
3. **Batas Controller vs Service:**
   - `*.controller.ts` hanya menangani dekorator rute, ekstraksi user/guard/DTO, dan memanggil service. Dilarang menulis query ORM atau logika bisnis di dalam controller.
   - `*.service.ts` bebas dari objek `Request`/`Response` Express/Fastify agar unit test dapat dijalankan tanpa mem-boot server HTTP.

<!-- checklist -->
- [ ] `ValidationPipe` global (whitelist + forbidNonWhitelisted) atau validasi Zod aktif di seluruh endpoint
- [ ] Global `ExceptionFilter` memetakan semua error ke `application/problem+json` tanpa membocorkan stack trace
- [ ] `enableShutdownHooks()` dan validasi env fail-fast aktif di bootstrap aplikasi
- [ ] Tidak ada `forwardRef` / circular dependency dan controller tidak berisi query DB atau logika bisnis
