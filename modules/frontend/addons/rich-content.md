---
id: frontend/addons/rich-content
domain: frontend
group: addons
title: Rich-Content Renderer Aman (Markdown + KaTeX)
description: Satu komponen renderer terpusat untuk Markdown dan rumus matematika KaTeX dengan sanitasi ketat, trust=false, dan isolasi error
order: 86
---

## Add-on Frontend: Rich-Content Renderer Aman (Markdown + KaTeX)

1. **Satu-Satunya Titik Render Konten Eksternal:**
   - Pusatkan seluruh rendering konten buatan pengguna/editor (artikel, dokumen, formula matematika) di **satu komponen/paket tunggal** (`src/components/molecules/shared/RichContent/` atau `packages/rich-content/`).
   - **Dilarang keras** merender Markdown atau HTML di komponen lain dengan `dangerouslySetInnerHTML` langsung.
2. **Pipeline Sanitasi Ketat & KaTeX Aman:**
   - Parse Markdown menjadi AST terstruktur (mis. `remark`/`rehype` + `rehype-sanitize` dengan schema whitelist ketat) sehingga HTML mentah (`<script>`, `<iframe>`, `<object>`, event handler `on*`, URL `javascript:`/`data:text/html`) selalu dibuang atau ditolak.
   - Pada renderer matematika **KaTeX**, wajib setel **`trust: false`** dan **`strict: "warn"`** (atau `throwOnError: false` dengan tampilan fallback error formula rapi agar satu rumus cacat tidak meruntuhkan seluruh halaman).
   - Untuk tautan eksternal hasil render, tambahkan `rel="noopener noreferrer"` dan batasi protokol hanya `https://`, `http://`, atau `mailto:`.
   - Untuk gambar/media di dalam konten, batasi domain sumber ke whitelist asset storage resmi dan bungkus renderer dengan error boundary lokal.
   - Wajib memiliki unit test regresi XSS terhadap korpus payload berbahaya (`<img src=x onerror=alert(1)>`, `[x](javascript:alert(1))`, `\href{javascript:alert(1)}{x}`).

<!-- checklist -->
- [ ] Seluruh konten Markdown/LaTeX melewati satu komponen RichContent terpusat tanpa `dangerouslySetInnerHTML` tersebar
- [ ] Pipeline sanitasi memblokir HTML mentah, atribut `on*`, dan URL `javascript:`, serta KaTeX menyetel `trust: false` dan isolasi error per blok
- [ ] Tersedia unit test regresi XSS yang membuktikan payload berbahaya tidak menghasilkan elemen atau URL eksekusi skrip
