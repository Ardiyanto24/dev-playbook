import { DOMAIN_GUIDE_FILES, type Domain, type ModuleDomain } from "./schema.js";

export const DOMAIN_SECTION_ORDER: readonly ModuleDomain[] = [
  "backend",
  "frontend",
  "database",
  "bridge",
  "git",
  "ops",
];

export interface DomainDisplayMeta {
  id: ModuleDomain;
  label: string;
  hint: string;
  description: string;
  guideFile: string | null;
}

export const DOMAIN_META: Readonly<Record<ModuleDomain, DomainDisplayMeta>> = {
  backend: {
    id: "backend",
    label: "Backend",
    hint: DOMAIN_GUIDE_FILES.backend,
    description: "Bahasa, framework HTTP, topologi layanan, pola kode, testing, dan monitoring.",
    guideFile: DOMAIN_GUIDE_FILES.backend,
  },
  frontend: {
    id: "frontend",
    label: "Frontend",
    hint: DOMAIN_GUIDE_FILES.frontend,
    description: "Framework UI, topologi aplikasi, styling, state management, testing, deploy, dan add-ons.",
    guideFile: DOMAIN_GUIDE_FILES.frontend,
  },
  database: {
    id: "database",
    label: "Database",
    hint: DOMAIN_GUIDE_FILES.database,
    description: "Engine DB, lapisan akses data, isolasi hak akses, migrasi, cache/queue, dan add-ons.",
    guideFile: DOMAIN_GUIDE_FILES.database,
  },
  bridge: {
    id: "bridge",
    label: "Komunikasi Lintas-Domain (Bridges)",
    hint: "Sinkronisasi FE <-> BE <-> DB <-> Ops",
    description:
      "Aturan berpasangan antar-domain: jalur akses jaringan, protokol API, realtime, transport autentikasi, dan konvensi JSON.",
    guideFile: null,
  },
  git: {
    id: "git",
    label: "Git & CI/CD",
    hint: DOMAIN_GUIDE_FILES.git,
    description: "Strategi branching, alur PR tim, dan strategi versioning tag rilis.",
    guideFile: DOMAIN_GUIDE_FILES.git,
  },
  ops: {
    id: "ops",
    label: "Infra & Ops",
    hint: DOMAIN_GUIDE_FILES.ops,
    description: "Reverse proxy VPS dan manajemen secret lintas environment.",
    guideFile: DOMAIN_GUIDE_FILES.ops,
  },
};

export interface GroupDisplayMeta {
  title: string;
  description: string;
  order: number;
  multiple: boolean;
}

export const GROUP_META: Readonly<Record<string, GroupDisplayMeta>> = {
  // Backend
  "backend/framework": {
    title: "Bahasa & Framework Backend",
    description: "Ekosistem runtime dan HTTP framework utama.",
    order: 10,
    multiple: false,
  },
  "backend/topology": {
    title: "Topologi Layanan",
    description: "Cara backend dipecah dan di-deploy.",
    order: 20,
    multiple: false,
  },
  "backend/pattern": {
    title: "Pola Kode Internal",
    description: "Struktur lapisan dan arah ketergantungan di dalam kode.",
    order: 30,
    multiple: false,
  },
  "backend/testing": {
    title: "Level Testing Backend",
    description: "Kedalaman pengujian otomatis yang wajib lulus.",
    order: 40,
    multiple: false,
  },
  "backend/monitoring": {
    title: "Monitoring Eksternal",
    description: "Pelacakan error dan metrik produksi.",
    order: 50,
    multiple: false,
  },

  // Frontend
  "frontend/framework": {
    title: "Framework Frontend",
    description: "Fondasi rendering dan routing antarmuka.",
    order: 10,
    multiple: false,
  },
  "frontend/topology": {
    title: "Topologi Aplikasi Frontend",
    description: "Jumlah aplikasi dan batas isolasi antar-paket.",
    order: 20,
    multiple: false,
  },
  "frontend/styling": {
    title: "Styling & CSS",
    description: "Pendekatan styling komponen (dapat dikombinasikan).",
    order: 30,
    multiple: true,
  },
  "frontend/state": {
    title: "State, Form & Data Fetching",
    description: "Pola pengambilan data dan pengelolaan state klien.",
    order: 40,
    multiple: true,
  },
  "frontend/testing": {
    title: "Level Testing Frontend",
    description: "Cakupan unit test, komponen, hingga E2E browser.",
    order: 50,
    multiple: false,
  },
  "frontend/deploy": {
    title: "Target Deploy Frontend",
    description: "Platform hosting produksi untuk aplikasi frontend.",
    order: 60,
    multiple: false,
  },
  "frontend/addons": {
    title: "Add-ons & Bahasa Frontend",
    description: "Fitur opsional seperti lokalisasi, rich-content, atau offline queue.",
    order: 70,
    multiple: true,
  },

  // Database
  "database/engine": {
    title: "Engine Database",
    description: "Sistem database utama dan hosting yang digunakan.",
    order: 10,
    multiple: false,
  },
  "database/access": {
    title: "Lapisan Akses Data",
    description: "ORM, query builder, atau SQL-first codegen (disaring sesuai bahasa backend).",
    order: 20,
    multiple: false,
  },
  "database/isolation": {
    title: "Model Koneksi & Isolasi Hak Akses",
    description: "Cara database membatasi hak baca dan tulis per audiens.",
    order: 30,
    multiple: false,
  },
  "database/schema": {
    title: "Tata Letak Skema",
    description: "Satu skema tunggal atau multi-skema per modul domain.",
    order: 40,
    multiple: false,
  },
  "database/tenancy": {
    title: "Model Tenancy",
    description: "Aplikasi tunggal atau multi-tenant dengan isolasi tenant_id.",
    order: 50,
    multiple: false,
  },
  "database/migration": {
    title: "Tool Migrasi Skema",
    description: "Alur migrasi SQL-first atau ORM-driven.",
    order: 60,
    multiple: false,
  },
  "database/deletion": {
    title: "Pola Penghapusan Data",
    description: "Soft delete dengan deleted_at atau hard delete permanen.",
    order: 70,
    multiple: false,
  },
  "database/timestamp": {
    title: "Pengelolaan Kolom updated_at",
    description: "Diperbarui lewat DB trigger atau dikelola lapisan aplikasi/ORM.",
    order: 80,
    multiple: false,
  },
  "database/cache-jobs": {
    title: "Caching & Background Jobs",
    description: "Strategi cache dan antrean tugas latar belakang.",
    order: 90,
    multiple: false,
  },
  "database/discipline": {
    title: "Level Disiplin Performa & Uji DB",
    description: "Cakupan seeding beban, EXPLAIN ANALYZE, dan uji hak akses CI.",
    order: 100,
    multiple: false,
  },
  "database/addons": {
    title: "Add-ons Database",
    description: "Fitur opsional keamanan dan skalabilitas database.",
    order: 110,
    multiple: true,
  },

  // Bridges
  "bridge/access": {
    title: "Jalur Akses Jaringan (FE <-> BE)",
    description: "Bagaimana browser terhubung ke API atau database.",
    order: 10,
    multiple: false,
  },
  "bridge/protocol": {
    title: "Gaya & Protokol API",
    description: "Kontrak pertukaran data antara frontend dan backend.",
    order: 20,
    multiple: false,
  },
  "bridge/realtime": {
    title: "Pelengkap Realtime",
    description: "Mekanisme pembaruan data berkala atau dorongan server.",
    order: 30,
    multiple: true,
  },
  "bridge/auth": {
    title: "Transport Autentikasi & Sesi",
    description: "Cara token atau sesi dikirim dan diamankan.",
    order: 40,
    multiple: false,
  },
  "bridge/conventions": {
    title: "Konvensi Key JSON",
    description: "Penamaan field payload JSON lintas frontend dan backend.",
    order: 50,
    multiple: false,
  },

  // Git
  "git/branching": {
    title: "Strategi Branching",
    description: "Alur branch pengembangan hingga rilis produksi.",
    order: 10,
    multiple: false,
  },
  "git/team": {
    title: "Skala Tim & Alur PR",
    description: "Review solo ringan atau multi-peran dengan CODEOWNERS.",
    order: 20,
    multiple: false,
  },
  "git/versioning": {
    title: "Strategi Tag Versioning",
    description: "Tag tunggal seluruh monorepo atau terpisah per unit.",
    order: 30,
    multiple: false,
  },

  // Ops
  "ops/proxy": {
    title: "Reverse Proxy VPS",
    description: "Pengelola TLS dan routing publik di depan container.",
    order: 10,
    multiple: false,
  },
  "ops/secrets": {
    title: "Manajemen Secret",
    description: "Cara menyimpan dan menyuntikkan rahasia per environment.",
    order: 20,
    multiple: true,
  },
};

export function getGroupMeta(domain: ModuleDomain, group: string): GroupDisplayMeta {
  const key = `${domain}/${group}`;
  const found = GROUP_META[key];
  if (found) {
    return found;
  }
  const title = group
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return {
    title,
    description: `Pilihan untuk grup ${key}.`,
    order: 999,
    multiple: group === "addons",
  };
}

export function isMultiSelectGroup(domain: ModuleDomain, group: string): boolean {
  return getGroupMeta(domain, group).multiple;
}

export function sortGroupNames(domain: ModuleDomain, groups: readonly string[]): string[] {
  return [...groups].sort((a, b) => {
    const orderDiff = getGroupMeta(domain, a).order - getGroupMeta(domain, b).order;
    if (orderDiff !== 0) return orderDiff;
    return a.localeCompare(b, "en");
  });
}

export function getDomainLabel(domain: Domain): { label: string; hint: string } {
  const meta = DOMAIN_META[domain];
  return { label: meta.label, hint: meta.hint };
}

export const CAPABILITY_LABELS: Readonly<Record<string, string>> = {
  "lang:go": "Backend Go",
  "lang:node": "Backend Node.js (NestJS)",
  "db:postgres-like": "Database PostgreSQL atau Supabase",
  "fe:react": "Frontend React (Next.js / Vite)",
  "fe:bff-capable": "Frontend Next.js (mendukung BFF)",
};

export function formatRequirementLabel(ref: string): string {
  return CAPABILITY_LABELS[ref] ?? `\`${ref}\``;
}
