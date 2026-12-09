---
id: frontend/styling/tailwind
domain: frontend
group: styling
title: Tailwind CSS (+ Primitif Radix / shadcn)
description: Utility-first styling berbasis Tailwind CSS dengan design tokens semantik dan komponen aksesibel berbasis Radix/shadcn
order: 41
---

## Styling: Tailwind CSS (+ Primitif Aksesibel)

1. **Token Semantik & Konsistensi:**
   - Konfigurasikan palet warna, tipografi, dan radius proyek melalui CSS variables semantik (`--bg`, `--surface`, `--text`, `--accent`, `--border`) yang terhubung ke tema Tailwind agar pergantian tema atau penyesuaian merek cukup diubah di satu tempat.
   - Gunakan helper penggabung class (`cn` berbasis `clsx` + `tailwind-merge`) pada komponen reusable agar override `className` dari parent aman dan tidak saling bertabrakan.
2. **Primitif Aksesibel & Batas Kompleksitas Class:**
   - Untuk komponen interaktif kompleks (Dialog, Dropdown, Popover, Tabs, Select, Tooltip), gunakan primitif aksesibel seperti **Radix UI / shadcn/ui** (di-wrap sebagai atom/molecule internal) daripada membangun ulang logika fokus & ARIA dari nol.
   - Jika daftar utility class pada satu elemen menjadi terlalu panjang atau kompleks (mis. varian state banyak), pecah menggunakan `cva` (*class-variance-authority*) atau kombinasikan secara disiplin dengan CSS Modules (bila keduanya aktif).
   - **Dilarang** menyusun nama class Tailwind secara dinamis lewat string interpolation (`bg-${color}-500`) karena tidak dapat dipindai oleh compiler Tailwind; selalu petakan ke literal class lengkap.

<!-- checklist -->
- [ ] Warna dan tipografi memakai token tema semantik tanpa nilai hex acak berulang di banyak komponen
- [ ] Komponen reusable menerima override `className` melalui helper `cn` (`clsx` + `tailwind-merge`) tanpa string interpolation class dinamis
- [ ] Kontrol interaktif kompleks (Dialog, Dropdown, Tabs, Select) memakai primitif aksesibel yang mendukung keyboard dan ARIA
