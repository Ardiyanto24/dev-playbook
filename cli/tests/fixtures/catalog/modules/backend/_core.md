---
id: backend/_core
domain: backend
group: _core
title: Backend Core
description: Standar inti backend untuk pengujian fixture
order: 10
---

## Prinsip Inti Backend

Validasi seluruh input pada boundary HTTP dan sediakan endpoint `/healthz` serta `/readyz`.

<!-- checklist -->
- [ ] Endpoint /healthz dan /readyz tersedia
- [ ] Error internal tidak membocorkan stack trace ke klien
