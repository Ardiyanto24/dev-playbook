---
id: database/addons/column-encryption
domain: database
group: addons
title: Enkripsi Kolom Sensitif (AES-256-GCM + Key Rotation)
description: Enkripsi tingkat aplikasi untuk kolom rahasia (bytea + enc_key_id) dengan kunci terpisah dari database dan backup DB
order: 88
---

<!-- target: database -->
## Add-on Database: Enkripsi Kolom Sensitif (`bytea` + `enc_key_id`)

1. **Pola Skema Kolom Terenkripsi:**
   - Kolom rahasia tingkat tinggi (mis. secret TOTP 2FA, nomor rekening bank, nomor identitas nasional, token OAuth pihak ketiga) disimpan sebagai **`bytea`** (atau `BLOB` di SQLite) dengan sufiks **`_enc`** (contoh: `secret_enc`, `account_number_enc`).
   - **Wajib** menyertakan kolom pendamping **`enc_key_id text NOT NULL`** pada tabel yang sama agar aplikasi tahu versi kunci mana yang dipakai mendekripsi tiap baris dan rotasi kunci dapat dilakukan bertahap tanpa downtime.
   - Jika nilai rahasia butuh pencarian kesetaraan (lookup eksak), simpan kolom terpisah berisi **blind index HMAC-SHA256** (`*_lookup_hash`) memakai pepper kunci terpisah, bukan menyimpan plaintext.

<!-- checklist -->
- [ ] Kolom rahasia sensitif disimpan dalam format `bytea`/`BLOB` (`*_enc`) disertai kolom `enc_key_id NOT NULL`
- [ ] Tidak ada plaintext kunci enkripsi atau nilai sensitif mentah yang disimpan di database maupun log migrasi

<!-- target: backend -->
## Implementasi Enkripsi AES-256-GCM & Rotasi Kunci di Backend

1. **Enkripsi Terotentikasi (AEAD):**
   - Gunakan **AES-256-GCM** (`crypto/aes` + `crypto/cipher` di Go atau `node:crypto` `aes-256-gcm` di Node) dengan nonce acak 96-bit unik dari CSPRNG pada setiap operasi enkripsi; simpan `nonce || ciphertext || authTag` dalam kolom `*_enc` dan ikatkan AAD (*Additional Authenticated Data*, mis. `table:column:row_id`) agar ciphertext tidak bisa dipindahkan antar baris.
2. **Dukungan Multi-Key & Rotasi Tanpa Downtime:**
   - Muat daftar kunci dari konfigurasi env (`ENC_KEYS="k1:<base64>,k2:<base64>"` dan `ENC_ACTIVE_KEY_ID="k2"`): enkripsi baru selalu memakai `ENC_ACTIVE_KEY_ID`, sementara dekripsi memilih kunci berdasarkan kolom `enc_key_id` baris terkait.
   - Dekripsi hanya dilakukan pada titik pemakaian paling akhir (mis. verifikasi TOTP atau tampilan admin yang diaudit) dan **dilarang** dicetak ke structured log atau dikirim ke Sentry.

<!-- checklist -->
- [ ] Enkripsi memakai AES-256-GCM dengan nonce CSPRNG unik per enkripsi dan AAD pengikat baris/kolom
- [ ] Backend mendukung multi-key (`ENC_KEYS` + `ENC_ACTIVE_KEY_ID`) untuk rotasi tanpa downtime dan hasil dekripsi tidak pernah masuk log

<!-- target: ops -->
## Isolasi `ENC_KEYS` dari Server & Backup Database

- **Garis merah operasional:** variabel `ENC_KEYS` hanya dipasang pada runtime aplikasi backend (via secret manager / `.env.prod` `chmod 600` di server app), **tidak pernah** diletakkan di server database, skrip migrasi, repositori Git, maupun di dalam arsip backup database.
- Simpan cadangan darurat `ENC_KEYS` secara terenkripsi di brankas rahasia organisasi yang terpisah dari penyedia storage backup DB sehingga kebocoran dump DB saja tetap tidak dapat dibaca.

<!-- checklist -->
- [ ] `ENC_KEYS` disimpan terpisah dari server DB dan tidak pernah ikut tersimpan dalam arsip backup database
- [ ] Prosedur rotasi kunci (`ENC_ACTIVE_KEY_ID` + backfill re-encryption) terdokumentasi di `ops/`
