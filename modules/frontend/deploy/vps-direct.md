---
id: frontend/deploy/vps-direct
domain: frontend
group: deploy
title: Deploy Frontend Langsung di VPS (Nginx / Node / PM2)
description: Penyajian frontend langsung di host VPS melalui Nginx statis atau proses Node.js terkelola PM2/systemd di belakang reverse proxy
order: 82
conflicts:
  - frontend/deploy/docker
  - frontend/deploy/vercel
  - frontend/deploy/cloudflare
---

<!-- target: frontend -->
## Target Deploy Frontend: Langsung di VPS (Nginx / Node / PM2)

1. **Artefak Build Deterministik:**
   - Bangun artefak memakai `pnpm install --frozen-lockfile && pnpm build` pada tahap CI atau folder rilis terpisah, bukan menimpa direktori aktif saat traffic berjalan.
   - **Aplikasi SPA statis (Vite / Native Web):** salin hasil `dist/` ke direktori rilis berversi (`/var/www/<app>/releases/<semver>`) lalu alihkan symlink `current` secara atomik; konfigurasi fallback SPA (`try_files $uri /index.html`) dan cache header panjang untuk aset ber-hash (`immutable`) serta `no-cache` untuk `index.html`.
   - **Aplikasi SSR Node (Next.js):** jalankan di atas proses manager **systemd** atau **PM2** (`ecosystem.config.cjs` ter-commit di `ops/`) yang hanya bind ke `127.0.0.1:<port>` (bukan `0.0.0.0`).

<!-- checklist -->
- [ ] Build memakai `pnpm install --frozen-lockfile && pnpm build` dengan rilis berversi/atomik dan cache header aset tepat
- [ ] Proses SSR Node hanya mengikat `127.0.0.1` di belakang reverse proxy VPS

<!-- target: ops -->
## Operasional Frontend Langsung di VPS

- Jalankan proses aplikasi dengan user OS non-root khusus (`deploy`/`www-app`), izin file env `chmod 600`, dan aktifkan log rotation (`logrotate` atau modul rotasi PM2) serta auto-restart saat crash/reboot (`pm2 startup` / `systemctl enable`).
- Simpan minimal 2–3 rilis sebelumnya di `/var/www/<app>/releases/` agar rollback instan cukup memindahkan symlink `current` + `pm2 reload` / `systemctl reload`.

<!-- checklist -->
- [ ] Proses aplikasi berjalan sebagai non-root user dengan auto-restart, log rotation, dan jalur rollback rilis sebelumnya

<!-- target: git -->
## CI/CD Deploy Frontend ke VPS

- Workflow CI/CD menjalankan `typecheck`, lint, test, dan build saat `frontend/**` berubah; deploy produksi via SSH/rsync atau artefak rilis hanya dipicu melalui tag rilis atau persetujuan eksplisit user.

<!-- checklist -->
- [ ] Deploy produksi ke VPS dipisahkan dari CI PR dan membutuhkan tag rilis atau izin eksplisit user
