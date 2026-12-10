#!/usr/bin/env node

// cli/src/index.ts
import { readFileSync as readFileSync7 } from "fs";
import { realpathSync } from "fs";
import { fileURLToPath as fileURLToPath2 } from "url";
import { Command } from "commander";

// cli/src/commands/form.ts
import { existsSync as existsSync4, mkdirSync as mkdirSync2, writeFileSync as writeFileSync2 } from "fs";
import { dirname as dirname2, resolve as resolve4 } from "path";

// cli/src/core/catalog.ts
import { existsSync, readFileSync as readFileSync2, readdirSync } from "fs";
import { join, resolve } from "path";
import yaml from "js-yaml";

// cli/src/core/parser.ts
import { readFileSync } from "fs";
import matter from "gray-matter";

// cli/src/core/schema.ts
import { z } from "zod";
var DOMAINS = ["frontend", "backend", "database", "git", "ops"];
var DomainSchema = z.enum(DOMAINS);
var MODULE_DOMAINS = [...DOMAINS, "bridge"];
var ModuleDomainSchema = z.enum(MODULE_DOMAINS);
var DOMAIN_GUIDE_FILES = {
  frontend: "FRONTEND_GUIDE.md",
  backend: "BACKEND_GUIDE.md",
  database: "DATABASE_GUIDE.md",
  git: "GIT_GUIDE.md",
  ops: "OPS_GUIDE.md"
};
function getGuideFilename(domain) {
  return DOMAIN_GUIDE_FILES[domain];
}
var ModuleIdSchema = z.string().min(1).regex(/^[a-z0-9][a-z0-9/_-]*$/, "Module ID must use lowercase letters, numbers, '/', '_', or '-'");
var TagOrIdSchema = z.string().min(1).regex(/^[a-z0-9][a-z0-9/:_-]*$/, "Reference must be a valid module ID or capability tag");
var SlugSchema = z.string().min(1).regex(/^[a-z0-9][a-z0-9_-]*$/, "Identifier must use lowercase letters, numbers, '_' or '-'");
var ModuleFrontmatterSchema = z.object({
  id: ModuleIdSchema,
  domain: ModuleDomainSchema,
  group: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  order: z.number().int().min(0),
  provides: z.array(TagOrIdSchema).default([]),
  requires: z.array(TagOrIdSchema).default([]),
  conflicts: z.array(TagOrIdSchema).default([]),
  auto_include: z.array(ModuleIdSchema).default([])
}).strict();
var UniqueDomainsSchema = z.array(DomainSchema).min(1).refine((items) => new Set(items).size === items.length, {
  message: "Domains must not contain duplicates"
});
var PresetSchema = z.object({
  id: SlugSchema,
  title: z.string().min(1),
  description: z.string().min(1),
  domains: UniqueDomainsSchema,
  modules: z.array(ModuleIdSchema).min(1)
}).strict();
var GuidesManifestSchema = z.object({
  schemaVersion: z.literal(1),
  catalogVersion: z.string().min(1),
  outDir: z.string().min(1),
  domains: UniqueDomainsSchema,
  preset: SlugSchema.nullable(),
  selected: z.array(ModuleIdSchema),
  resolved: z.array(ModuleIdSchema).min(1)
}).strict();

// cli/src/core/parser.ts
var TARGET_DIRECTIVE_RE = /^<!--\s*target:\s*([^\s>]+)\s*-->$/;
var CHECKLIST_DIRECTIVE_RE = /^<!--\s*checklist\s*-->$/;
var CHECKLIST_ITEM_RE = /^[-*]\s+(?:\[[ xX]\]\s+)?(.+)$/;
var FENCE_RE = /^(`{3,}|~{3,})/;
function updateFenceState(line, activeFence) {
  const trimmed = line.trimStart();
  const match = FENCE_RE.exec(trimmed);
  if (!match) {
    return activeFence;
  }
  const marker = match[1];
  if (activeFence === null) {
    return marker;
  }
  if (trimmed.startsWith(activeFence[0].repeat(activeFence.length)) && trimmed.trim() === marker) {
    return null;
  }
  return activeFence;
}
function splitBodyAndChecklist(content, filePath, target) {
  const lines = content.split("\n");
  const bodyLines = [];
  const checklist = [];
  let activeFence = null;
  let inChecklist = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!inChecklist) {
      activeFence = updateFenceState(line, activeFence);
      if (activeFence === null && CHECKLIST_DIRECTIVE_RE.test(trimmed)) {
        inChecklist = true;
        continue;
      }
      bodyLines.push(line);
      continue;
    }
    if (trimmed === "") {
      continue;
    }
    const itemMatch = CHECKLIST_ITEM_RE.exec(trimmed);
    if (!itemMatch) {
      throw new Error(
        `Invalid checklist line in ${filePath} (target: ${target}): "${trimmed}"`
      );
    }
    checklist.push(itemMatch[1].trim());
  }
  const body = bodyLines.join("\n").trim();
  if (body.length === 0) {
    throw new Error(`Empty content block in ${filePath} (target: ${target})`);
  }
  return { target, body, checklist };
}
function splitTargetSections(content, filePath) {
  const lines = content.split("\n");
  const sections = [];
  const seenTargets = /* @__PURE__ */ new Set();
  const preambleLines = [];
  let activeFence = null;
  let current = null;
  for (const line of lines) {
    activeFence = updateFenceState(line, activeFence);
    const targetMatch = activeFence === null ? TARGET_DIRECTIVE_RE.exec(line.trim()) : null;
    if (targetMatch) {
      const rawTarget = targetMatch[1];
      const parsedTarget = DomainSchema.safeParse(rawTarget);
      if (!parsedTarget.success) {
        throw new Error(`Unknown target domain "${rawTarget}" in ${filePath}`);
      }
      const target = parsedTarget.data;
      if (seenTargets.has(target)) {
        throw new Error(`Duplicate target block "${target}" in ${filePath}`);
      }
      seenTargets.add(target);
      current = { target, lines: [] };
      sections.push(current);
      continue;
    }
    if (current) {
      current.lines.push(line);
    } else {
      preambleLines.push(line);
    }
  }
  if (sections.length > 0 && preambleLines.join("\n").trim().length > 0) {
    throw new Error(`Unexpected content before first <!-- target: ... --> block in ${filePath}`);
  }
  return sections.map((section) => ({
    target: section.target,
    raw: section.lines.join("\n")
  }));
}
function parseModuleContent(rawContent, filePath) {
  const normalized = rawContent.replace(/\r\n/g, "\n");
  let parsedMatter;
  try {
    parsedMatter = matter(normalized);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse YAML frontmatter in ${filePath}: ${message}`);
  }
  const frontmatterResult = ModuleFrontmatterSchema.safeParse(parsedMatter.data);
  if (!frontmatterResult.success) {
    const details = frontmatterResult.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
    throw new Error(`Invalid frontmatter in ${filePath}: ${details}`);
  }
  const frontmatter = frontmatterResult.data;
  const targetSections = splitTargetSections(parsedMatter.content, filePath);
  if (targetSections.length === 0) {
    if (frontmatter.domain === "bridge") {
      throw new Error(
        `Bridge module ${filePath} must declare at least one <!-- target: ... --> block`
      );
    }
    return {
      filePath,
      frontmatter,
      fragments: [splitBodyAndChecklist(parsedMatter.content, filePath, frontmatter.domain)]
    };
  }
  return {
    filePath,
    frontmatter,
    fragments: targetSections.map(
      (section) => splitBodyAndChecklist(section.raw, filePath, section.target)
    )
  };
}
function parseModuleFile(filePath) {
  return parseModuleContent(readFileSync(filePath, "utf8"), filePath);
}

// cli/src/core/catalog.ts
function compareText(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function collectFiles(dir, predicate) {
  if (!existsSync(dir)) {
    return [];
  }
  const entries = readdirSync(dir, { withFileTypes: true }).sort(
    (a, b) => compareText(a.name, b.name)
  );
  const results = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, predicate));
    } else if (entry.isFile() && predicate(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}
function readCatalogVersion(rootDir) {
  const pkgPath = join(rootDir, "package.json");
  if (!existsSync(pkgPath)) {
    return "0.0.0";
  }
  try {
    const parsed = JSON.parse(readFileSync2(pkgPath, "utf8"));
    return typeof parsed.version === "string" && parsed.version.length > 0 ? parsed.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}
function parsePresetFile(filePath) {
  let raw;
  try {
    raw = yaml.load(readFileSync2(filePath, "utf8"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to parse YAML preset ${filePath}: ${message}`);
  }
  const result = PresetSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
    throw new Error(`Invalid preset in ${filePath}: ${details}`);
  }
  return { filePath, config: result.data };
}
function loadCatalog(rootDir) {
  const resolvedRoot = resolve(rootDir);
  if (!existsSync(resolvedRoot)) {
    throw new Error(`Catalog root does not exist: ${resolvedRoot}`);
  }
  const moduleFiles = collectFiles(join(resolvedRoot, "modules"), (name) => name.endsWith(".md"));
  const presetFiles = collectFiles(
    join(resolvedRoot, "presets"),
    (name) => name.endsWith(".yaml") || name.endsWith(".yml")
  );
  const moduleMap = /* @__PURE__ */ new Map();
  for (const filePath of moduleFiles) {
    const mod = parseModuleFile(filePath);
    const existing = moduleMap.get(mod.frontmatter.id);
    if (existing) {
      throw new Error(
        `Duplicate module ID "${mod.frontmatter.id}" found in:
  - ${existing.filePath}
  - ${mod.filePath}`
      );
    }
    moduleMap.set(mod.frontmatter.id, mod);
  }
  const presetMap = /* @__PURE__ */ new Map();
  for (const filePath of presetFiles) {
    const preset = parsePresetFile(filePath);
    const existing = presetMap.get(preset.config.id);
    if (existing) {
      throw new Error(
        `Duplicate preset ID "${preset.config.id}" found in:
  - ${existing.filePath}
  - ${preset.filePath}`
      );
    }
    presetMap.set(preset.config.id, preset);
  }
  const modules = Array.from(moduleMap.values()).sort((a, b) => {
    const domainCmp = compareText(a.frontmatter.domain, b.frontmatter.domain);
    if (domainCmp !== 0) return domainCmp;
    const orderCmp = a.frontmatter.order - b.frontmatter.order;
    if (orderCmp !== 0) return orderCmp;
    return compareText(a.frontmatter.id, b.frontmatter.id);
  });
  const presets = Array.from(presetMap.values()).sort(
    (a, b) => compareText(a.config.id, b.config.id)
  );
  const version = readCatalogVersion(resolvedRoot);
  return {
    rootDir: resolvedRoot,
    version,
    modules,
    presets,
    getModule(id) {
      return moduleMap.get(id);
    },
    getModulesByDomain(domain) {
      return modules.filter((mod) => mod.frontmatter.domain === domain);
    },
    getGroupsForDomain(domain) {
      const groupMinOrder = /* @__PURE__ */ new Map();
      for (const mod of modules) {
        if (mod.frontmatter.domain !== domain) continue;
        const current = groupMinOrder.get(mod.frontmatter.group);
        if (current === void 0 || mod.frontmatter.order < current) {
          groupMinOrder.set(mod.frontmatter.group, mod.frontmatter.order);
        }
      }
      return Array.from(groupMinOrder.entries()).sort((a, b) => a[1] - b[1] || compareText(a[0], b[0])).map(([group]) => group);
    },
    getPreset(id) {
      return presetMap.get(id);
    }
  };
}

// cli/src/core/form.ts
import yaml2 from "js-yaml";
import { z as z2 } from "zod";

// cli/src/core/groups.ts
var DOMAIN_SECTION_ORDER = [
  "backend",
  "frontend",
  "database",
  "bridge",
  "git",
  "ops"
];
var DOMAIN_META = {
  backend: {
    id: "backend",
    label: "Backend",
    hint: DOMAIN_GUIDE_FILES.backend,
    description: "Bahasa, framework HTTP, topologi layanan, pola kode, testing, dan monitoring.",
    guideFile: DOMAIN_GUIDE_FILES.backend
  },
  frontend: {
    id: "frontend",
    label: "Frontend",
    hint: DOMAIN_GUIDE_FILES.frontend,
    description: "Framework UI, topologi aplikasi, styling, state management, testing, deploy, dan add-ons.",
    guideFile: DOMAIN_GUIDE_FILES.frontend
  },
  database: {
    id: "database",
    label: "Database",
    hint: DOMAIN_GUIDE_FILES.database,
    description: "Engine DB, lapisan akses data, isolasi hak akses, migrasi, cache/queue, dan add-ons.",
    guideFile: DOMAIN_GUIDE_FILES.database
  },
  bridge: {
    id: "bridge",
    label: "Komunikasi Lintas-Domain (Bridges)",
    hint: "Sinkronisasi FE <-> BE <-> DB <-> Ops",
    description: "Aturan berpasangan antar-domain: jalur akses jaringan, protokol API, realtime, transport autentikasi, dan konvensi JSON.",
    guideFile: null
  },
  git: {
    id: "git",
    label: "Git & CI/CD",
    hint: DOMAIN_GUIDE_FILES.git,
    description: "Strategi branching, alur PR tim, dan strategi versioning tag rilis.",
    guideFile: DOMAIN_GUIDE_FILES.git
  },
  ops: {
    id: "ops",
    label: "Infra & Ops",
    hint: DOMAIN_GUIDE_FILES.ops,
    description: "Reverse proxy VPS dan manajemen secret lintas environment.",
    guideFile: DOMAIN_GUIDE_FILES.ops
  }
};
var GROUP_META = {
  // Backend
  "backend/framework": {
    title: "Bahasa & Framework Backend",
    description: "Ekosistem runtime dan HTTP framework utama.",
    order: 10,
    multiple: false
  },
  "backend/topology": {
    title: "Topologi Layanan",
    description: "Cara backend dipecah dan di-deploy.",
    order: 20,
    multiple: false
  },
  "backend/pattern": {
    title: "Pola Kode Internal",
    description: "Struktur lapisan dan arah ketergantungan di dalam kode.",
    order: 30,
    multiple: false
  },
  "backend/testing": {
    title: "Level Testing Backend",
    description: "Kedalaman pengujian otomatis yang wajib lulus.",
    order: 40,
    multiple: false
  },
  "backend/monitoring": {
    title: "Monitoring Eksternal",
    description: "Pelacakan error dan metrik produksi.",
    order: 50,
    multiple: false
  },
  // Frontend
  "frontend/framework": {
    title: "Framework Frontend",
    description: "Fondasi rendering dan routing antarmuka.",
    order: 10,
    multiple: false
  },
  "frontend/topology": {
    title: "Topologi Aplikasi Frontend",
    description: "Jumlah aplikasi dan batas isolasi antar-paket.",
    order: 20,
    multiple: false
  },
  "frontend/styling": {
    title: "Styling & CSS",
    description: "Pendekatan styling komponen (dapat dikombinasikan).",
    order: 30,
    multiple: true
  },
  "frontend/state": {
    title: "State, Form & Data Fetching",
    description: "Pola pengambilan data dan pengelolaan state klien.",
    order: 40,
    multiple: true
  },
  "frontend/testing": {
    title: "Level Testing Frontend",
    description: "Cakupan unit test, komponen, hingga E2E browser.",
    order: 50,
    multiple: false
  },
  "frontend/deploy": {
    title: "Target Deploy Frontend",
    description: "Platform hosting produksi untuk aplikasi frontend.",
    order: 60,
    multiple: false
  },
  "frontend/addons": {
    title: "Add-ons & Bahasa Frontend",
    description: "Fitur opsional seperti lokalisasi, rich-content, atau offline queue.",
    order: 70,
    multiple: true
  },
  // Database
  "database/engine": {
    title: "Engine Database",
    description: "Sistem database utama dan hosting yang digunakan.",
    order: 10,
    multiple: false
  },
  "database/access": {
    title: "Lapisan Akses Data",
    description: "ORM, query builder, atau SQL-first codegen (disaring sesuai bahasa backend).",
    order: 20,
    multiple: false
  },
  "database/isolation": {
    title: "Model Koneksi & Isolasi Hak Akses",
    description: "Cara database membatasi hak baca dan tulis per audiens.",
    order: 30,
    multiple: false
  },
  "database/schema": {
    title: "Tata Letak Skema",
    description: "Satu skema tunggal atau multi-skema per modul domain.",
    order: 40,
    multiple: false
  },
  "database/tenancy": {
    title: "Model Tenancy",
    description: "Aplikasi tunggal atau multi-tenant dengan isolasi tenant_id.",
    order: 50,
    multiple: false
  },
  "database/migration": {
    title: "Tool Migrasi Skema",
    description: "Alur migrasi SQL-first atau ORM-driven.",
    order: 60,
    multiple: false
  },
  "database/deletion": {
    title: "Pola Penghapusan Data",
    description: "Soft delete dengan deleted_at atau hard delete permanen.",
    order: 70,
    multiple: false
  },
  "database/timestamp": {
    title: "Pengelolaan Kolom updated_at",
    description: "Diperbarui lewat DB trigger atau dikelola lapisan aplikasi/ORM.",
    order: 80,
    multiple: false
  },
  "database/cache-jobs": {
    title: "Caching & Background Jobs",
    description: "Strategi cache dan antrean tugas latar belakang.",
    order: 90,
    multiple: false
  },
  "database/discipline": {
    title: "Level Disiplin Performa & Uji DB",
    description: "Cakupan seeding beban, EXPLAIN ANALYZE, dan uji hak akses CI.",
    order: 100,
    multiple: false
  },
  "database/addons": {
    title: "Add-ons Database",
    description: "Fitur opsional keamanan dan skalabilitas database.",
    order: 110,
    multiple: true
  },
  // Bridges
  "bridge/access": {
    title: "Jalur Akses Jaringan (FE <-> BE)",
    description: "Bagaimana browser terhubung ke API atau database.",
    order: 10,
    multiple: false
  },
  "bridge/protocol": {
    title: "Gaya & Protokol API",
    description: "Kontrak pertukaran data antara frontend dan backend.",
    order: 20,
    multiple: false
  },
  "bridge/realtime": {
    title: "Pelengkap Realtime",
    description: "Mekanisme pembaruan data berkala atau dorongan server.",
    order: 30,
    multiple: true
  },
  "bridge/auth": {
    title: "Transport Autentikasi & Sesi",
    description: "Cara token atau sesi dikirim dan diamankan.",
    order: 40,
    multiple: false
  },
  "bridge/conventions": {
    title: "Konvensi Key JSON",
    description: "Penamaan field payload JSON lintas frontend dan backend.",
    order: 50,
    multiple: false
  },
  // Git
  "git/branching": {
    title: "Strategi Branching",
    description: "Alur branch pengembangan hingga rilis produksi.",
    order: 10,
    multiple: false
  },
  "git/team": {
    title: "Skala Tim & Alur PR",
    description: "Review solo ringan atau multi-peran dengan CODEOWNERS.",
    order: 20,
    multiple: false
  },
  "git/versioning": {
    title: "Strategi Tag Versioning",
    description: "Tag tunggal seluruh monorepo atau terpisah per unit.",
    order: 30,
    multiple: false
  },
  // Ops
  "ops/proxy": {
    title: "Reverse Proxy VPS",
    description: "Pengelola TLS dan routing publik di depan container.",
    order: 10,
    multiple: false
  },
  "ops/secrets": {
    title: "Manajemen Secret",
    description: "Cara menyimpan dan menyuntikkan rahasia per environment.",
    order: 20,
    multiple: true
  }
};
function getGroupMeta(domain, group) {
  const key = `${domain}/${group}`;
  const found = GROUP_META[key];
  if (found) {
    return found;
  }
  const title = group.split(/[-_]/).filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
  return {
    title,
    description: `Pilihan untuk grup ${key}.`,
    order: 999,
    multiple: group === "addons"
  };
}
function isMultiSelectGroup(domain, group) {
  return getGroupMeta(domain, group).multiple;
}
function sortGroupNames(domain, groups) {
  return [...groups].sort((a, b) => {
    const orderDiff = getGroupMeta(domain, a).order - getGroupMeta(domain, b).order;
    if (orderDiff !== 0) return orderDiff;
    return a.localeCompare(b, "en");
  });
}
var CAPABILITY_LABELS = {
  "lang:go": "Backend Go",
  "lang:node": "Backend Node.js (NestJS)",
  "db:postgres-like": "Database PostgreSQL atau Supabase",
  "fe:react": "Frontend React (Next.js / Vite)",
  "fe:bff-capable": "Frontend Next.js (mendukung BFF)"
};
function formatRequirementLabel(ref) {
  return CAPABILITY_LABELS[ref] ?? `\`${ref}\``;
}

// cli/src/core/generators.ts
import { existsSync as existsSync3, mkdirSync, readFileSync as readFileSync4, writeFileSync } from "fs";
import { basename, join as join3, resolve as resolve3 } from "path";

// cli/src/core/paths.ts
import { existsSync as existsSync2, readFileSync as readFileSync3 } from "fs";
import { dirname, join as join2, resolve as resolve2 } from "path";
import { fileURLToPath } from "url";
var PACKAGE_NAME = "dev-playbook";
function isAgentGuidesRoot(dir) {
  const pkgPath = join2(dir, "package.json");
  if (!existsSync2(pkgPath)) {
    return false;
  }
  try {
    const parsed = JSON.parse(readFileSync3(pkgPath, "utf8"));
    return parsed.name === PACKAGE_NAME;
  } catch {
    return false;
  }
}
function resolvePackageRoot(fromUrl = import.meta.url) {
  let current = dirname(fileURLToPath(fromUrl));
  while (true) {
    if (isAgentGuidesRoot(current)) {
      return current;
    }
    const parent = resolve2(current, "..");
    if (parent === current) {
      throw new Error(`Could not locate ${PACKAGE_NAME} package root from ${fromUrl}`);
    }
    current = parent;
  }
}
function getPackagePaths(rootDir = resolvePackageRoot()) {
  const root = resolve2(rootDir);
  return {
    root,
    modulesDir: join2(root, "modules"),
    presetsDir: join2(root, "presets"),
    templatesDir: join2(root, "templates"),
    packageJsonPath: join2(root, "package.json")
  };
}

// cli/src/core/generators.ts
var MANIFEST_FILENAME = ".guides.json";
var AGENTS_FILENAME = "AGENTS.md";
var DOMAIN_DESCRIPTIONS = {
  frontend: "Frontend (UI, komponen, state, testing, deploy)",
  backend: "Backend (API, arsitektur service, runtime, testing)",
  database: "Database (skema, migrasi, isolasi akses, performa)",
  git: "Git & CI/CD (branching, commit, PR, versioning)",
  ops: "Infra & Ops (Docker, reverse proxy, secrets, backup, deploy)"
};
function normalizeOutDir(outDir) {
  const posix = outDir.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  return posix.length > 0 ? posix : "docs/guide";
}
function writeGeneratedGuides(projectRoot, outDir, guides) {
  const normalizedOut = normalizeOutDir(outDir);
  const outDirPath = resolve3(projectRoot, normalizedOut);
  mkdirSync(outDirPath, { recursive: true });
  const written = [];
  const unchanged = [];
  for (const guide of guides) {
    const filePath = join3(outDirPath, guide.filename);
    if (existsSync3(filePath)) {
      const existing = readFileSync4(filePath, "utf8").replace(/\r\n/g, "\n");
      if (existing === guide.content) {
        unchanged.push(filePath);
        continue;
      }
    }
    writeFileSync(filePath, guide.content, "utf8");
    written.push(filePath);
  }
  return { outDirPath, written, unchanged };
}
function writeManifest(projectRoot, manifest) {
  const activeSet = new Set(manifest.domains);
  const normalized = GuidesManifestSchema.parse({
    ...manifest,
    outDir: normalizeOutDir(manifest.outDir),
    domains: DOMAINS.filter((d) => activeSet.has(d))
  });
  const manifestPath = join3(resolve3(projectRoot), MANIFEST_FILENAME);
  writeFileSync(manifestPath, `${JSON.stringify(normalized, null, 2)}
`, "utf8");
  return manifestPath;
}
function readManifest(projectRoot) {
  const manifestPath = join3(resolve3(projectRoot), MANIFEST_FILENAME);
  if (!existsSync3(manifestPath)) {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(readFileSync4(manifestPath, "utf8"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in ${manifestPath}: ${message}`);
  }
  const result = GuidesManifestSchema.safeParse(parsed);
  if (!result.success) {
    const details = result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
    throw new Error(`Invalid manifest schema in ${manifestPath}: ${details}`);
  }
  return result.data;
}
function renderAgentsMd(options) {
  const templatePath = options.templatePath ?? join3(getPackagePaths().templatesDir, "AGENTS.md.tmpl");
  const template = readFileSync4(templatePath, "utf8").replace(/\r\n/g, "\n");
  const normalizedOut = normalizeOutDir(options.outDir);
  const activeSet = new Set(options.domains);
  const orderedDomains = DOMAINS.filter((d) => activeSet.has(d));
  const guideLinks = orderedDomains.map((domain) => {
    const filename = getGuideFilename(domain);
    return `- [${filename}](./${normalizedOut}/${filename}): ${DOMAIN_DESCRIPTIONS[domain]}`;
  }).join("\n");
  const replacements = {
    "{{PROJECT_NAME}}": options.projectName ?? "project",
    "{{PRD_PATH}}": options.prdPath ?? "docs/PRD.md",
    "{{OUT_DIR}}": normalizedOut,
    "{{GUIDE_LINKS}}": guideLinks,
    "{{CATALOG_VERSION}}": options.catalogVersion
  };
  let rendered = template;
  for (const [token, value] of Object.entries(replacements)) {
    rendered = rendered.split(token).join(value);
  }
  return rendered.endsWith("\n") ? rendered : `${rendered}
`;
}
function writeAgentsMd(projectRoot, options) {
  const resolvedRoot = resolve3(projectRoot);
  const targetPath = join3(resolvedRoot, AGENTS_FILENAME);
  const existed = existsSync3(targetPath);
  if (existed && !options.force) {
    return { path: targetPath, status: "skipped" };
  }
  const content = renderAgentsMd({
    ...options,
    projectName: options.projectName ?? basename(resolvedRoot)
  });
  writeFileSync(targetPath, content, "utf8");
  return {
    path: targetPath,
    status: existed ? "overwritten" : "created"
  };
}

// cli/src/core/form.ts
var YamlFormConfigSchema = z2.object({
  preset: z2.string().trim().nullable().optional(),
  domains: z2.array(DomainSchema).optional(),
  modules: z2.array(z2.string().trim().min(1)).optional(),
  out_dir: z2.string().trim().min(1).optional(),
  outDir: z2.string().trim().min(1).optional(),
  prd_path: z2.string().trim().min(1).optional(),
  prdPath: z2.string().trim().min(1).optional()
}).strict();
function getInitialSelection(catalog, presetId) {
  if (presetId) {
    const preset = catalog.getPreset(presetId);
    if (!preset) {
      const available = catalog.presets.map((p) => p.config.id).join(", ");
      throw new Error(`Unknown preset "${presetId}". Available presets: ${available}`);
    }
    return {
      preset: preset.config.id,
      domains: new Set(preset.config.domains),
      modules: new Set(preset.config.modules)
    };
  }
  return {
    preset: null,
    domains: new Set(DOMAINS),
    modules: /* @__PURE__ */ new Set()
  };
}
function formatModuleNotes(mod) {
  const notes = [];
  if (mod.frontmatter.requires.length > 0) {
    const reqs = mod.frontmatter.requires.map(formatRequirementLabel).join(", ");
    notes.push(`Syarat: ${reqs}`);
  }
  if (mod.frontmatter.auto_include.length > 0) {
    const autos = mod.frontmatter.auto_include.map((id) => `\`${id}\``).join(", ");
    notes.push(`Otomatis tambah: ${autos}`);
  }
  return notes.length > 0 ? ` *(${notes.join(" | ")})*` : "";
}
function generateMarkdownForm(catalog, options = {}) {
  const outDir = normalizeOutDir(options.outDir ?? "docs/guide");
  const prdPath = options.prdPath ?? "docs/PRD.md";
  const initial = getInitialSelection(catalog, options.presetId);
  const lines = [
    `<!-- dev-playbook-form:md | catalog v${catalog.version} -->`,
    `<!-- Dihasilkan otomatis dari katalog dev-playbook (${catalog.modules.length} modul, ${catalog.presets.length} preset). -->`,
    "",
    "# Formulir Pemilihan Standar Proyek (`dev-playbook`)",
    "",
    "Gunakan dokumen ini sebagai **bahan diskusi arsitektur awal** bersama tim atau AI coding agent sebelum mengompilasi panduan proyek.",
    "",
    "## Cara Menggunakan Formulir Ini",
    "",
    "1. Tentukan **Domain Aktif** dan centang opsi yang disepakati dengan mengubah `- [ ]` menjadi `- [x]`.",
    "2. Jika ingin mulai cepat, lihat tabel **Preset Cepat** di bawah atau jalankan `pnpm dlx github:Ardiyanto24/dev-playbook form --preset <id>` agar kotak centang langsung terisi dari preset lalu sesuaikan seperlunya.",
    "3. Uji kompatibilitas dan lihat pratinjau file yang akan dibuat (tanpa menulis file apa pun):",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md --dry-run",
    "   ```",
    "4. Setelah kombinasi disepakati, hasilkan panduan ke proyek:",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md",
    "   ```",
    "",
    "---",
    "",
    "## Pengaturan Proyek",
    "",
    "Edit nilai di dalam backtick jika berbeda dari default:",
    "",
    `- out_dir: \`${outDir}\``,
    `- prd_path: \`${prdPath}\``,
    `- preset: \`${initial.preset ?? ""}\` *(opsional: isi ID preset hanya jika tidak mencentang modul manual di bawah)*`,
    "",
    "---",
    "",
    "## Referensi Preset Cepat",
    "",
    "| Preset ID | Domain Aktif | Ringkasan Stack |",
    "|---|---|---|"
  ];
  for (const preset of catalog.presets) {
    lines.push(
      `| \`${preset.config.id}\` | ${preset.config.domains.join(", ")} | ${preset.config.description} |`
    );
  }
  lines.push(
    "",
    "---",
    "",
    "## Domain Aktif",
    "",
    "Centang domain yang digunakan proyek ini. Modul `_core` setiap domain aktif otomatis disertakan saat kompilasi.",
    ""
  );
  for (const domain of DOMAINS) {
    const meta = DOMAIN_META[domain];
    const mark = initial.domains.has(domain) ? "x" : " ";
    lines.push(`- [${mark}] \`${domain}\` **${meta.label}** (${meta.hint}): ${meta.description}`);
  }
  let sectionNum = 1;
  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groups = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
    if (groups.length === 0) continue;
    lines.push("", "---", "", `## ${sectionNum}. ${domainMeta.label}`, "");
    sectionNum += 1;
    if (domain === "bridge") {
      lines.push(
        "Pilih bagian ini jika proyek memakai minimal 2 domain inti (`frontend`, `backend`, `database`). Modul `bridges/conventions/_core` otomatis disertakan bila ada bridge aktif."
      );
    } else {
      lines.push(
        `Modul wajib \`${domain}/_core\` otomatis ikut saat domain \`${domain}\` aktif. Output: \`${domainMeta.guideFile}\`.`
      );
    }
    for (const group of groups) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group);
      if (mods.length === 0) continue;
      const modeLabel = groupMeta.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
      lines.push("", `### ${groupMeta.title} (${modeLabel})`, "", `${groupMeta.description}`, "");
      for (const mod of mods) {
        const mark = initial.modules.has(mod.frontmatter.id) ? "x" : " ";
        const notes = formatModuleNotes(mod);
        lines.push(
          `- [${mark}] \`${mod.frontmatter.id}\` **${mod.frontmatter.title}**: ${mod.frontmatter.description}${notes}`
        );
      }
    }
  }
  lines.push(
    "",
    "---",
    "",
    "## Catatan Diskusi Tim (Opsional)",
    "",
    "Bagian ini diabaikan oleh CLI. Gunakan untuk mencatat alasan pemilihan stack, batasan proyek, atau catatan keputusan arsitektur.",
    "",
    "- Alasan pemilihan stack utama:",
    "- Pengecualian atau catatan khusus untuk `AGENTS.md`:",
    ""
  );
  return lines.join("\n");
}
function generateYamlForm(catalog, options = {}) {
  const outDir = normalizeOutDir(options.outDir ?? "docs/guide");
  const prdPath = options.prdPath ?? "docs/PRD.md";
  const initial = getInitialSelection(catalog, options.presetId);
  const lines = [
    `# dev-playbook-form:yaml | catalog v${catalog.version}`,
    `# Dihasilkan otomatis dari katalog dev-playbook (${catalog.modules.length} modul, ${catalog.presets.length} preset).`,
    "# Cara pakai:",
    "#   1. Hapus tanda komentar (#) pada modul yang ingin dipakai (atau isi field preset).",
    "#   2. Preview: pnpm dlx github:Ardiyanto24/dev-playbook init --config playbook.form.yaml --dry-run",
    "#   3. Compile: pnpm dlx github:Ardiyanto24/dev-playbook init --config playbook.form.yaml",
    "",
    `out_dir: ${outDir}`,
    `prd_path: ${prdPath}`,
    "",
    "# Opsional: isi salah satu preset di bawah jika tidak memilih modules manual:",
    ...catalog.presets.map((p) => `#   - ${p.config.id}: ${p.config.description}`),
    `preset: ${initial.preset ? initial.preset : "null"}`,
    "",
    "domains:"
  ];
  for (const domain of DOMAINS) {
    const prefix = initial.domains.has(domain) ? "  - " : "  # - ";
    lines.push(`${prefix}${domain} # ${DOMAIN_META[domain].hint}`);
  }
  lines.push("", "modules:");
  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groups = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
    if (groups.length === 0) continue;
    lines.push("", `  # === ${domainMeta.label} ===`);
    for (const group of groups) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group);
      if (mods.length === 0) continue;
      const modeLabel = groupMeta.multiple ? "multi-select" : "pilih 1";
      lines.push(`  # ${groupMeta.title} (${modeLabel})`);
      for (const mod of mods) {
        const prefix = initial.modules.has(mod.frontmatter.id) ? "  - " : "  # - ";
        const reqSuffix = mod.frontmatter.requires.length > 0 ? ` [syarat: ${mod.frontmatter.requires.join(", ")}]` : "";
        lines.push(`${prefix}${mod.frontmatter.id} # ${mod.frontmatter.title}${reqSuffix}`);
      }
    }
  }
  lines.push("");
  return lines.join("\n");
}
function stripFencedCodeBlocks(content) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) {
      out.push(line);
    }
  }
  return out.join("\n");
}
function parseMarkdownForm(content, sourceLabel) {
  const cleaned = stripFencedCodeBlocks(content);
  const lines = cleaned.split("\n");
  let outDir;
  let prdPath;
  let preset = null;
  const domains = [];
  const modules = [];
  const domainSet = new Set(DOMAINS);
  const settingRe = /^-\s+(out_dir|prd_path|preset)\s*:\s*`([^`]*)`/i;
  const checkedItemRe = /^-\s+\[[xX]\]\s+`([^`]+)`/;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    const settingMatch = settingRe.exec(line);
    if (settingMatch) {
      const key = settingMatch[1].toLowerCase();
      const value = settingMatch[2].trim();
      if (key === "out_dir" && value.length > 0) {
        outDir = normalizeOutDir(value);
      } else if (key === "prd_path" && value.length > 0) {
        prdPath = value;
      } else if (key === "preset" && value.length > 0 && value.toLowerCase() !== "null") {
        preset = value;
      }
      continue;
    }
    const checkMatch = checkedItemRe.exec(line);
    if (checkMatch) {
      const token = checkMatch[1].trim();
      if (domainSet.has(token)) {
        if (!domains.includes(token)) {
          domains.push(token);
        }
      } else if (token.includes("/")) {
        if (!modules.includes(token)) {
          modules.push(token);
        }
      }
    }
  }
  if (domains.length === 0 && !preset) {
    throw new Error(
      `Formulir Markdown ${sourceLabel} tidak memiliki domain yang dicentang (- [x] \`domain\`) maupun preset.`
    );
  }
  return {
    format: "md",
    preset,
    domains,
    modules,
    outDir,
    prdPath
  };
}
function parseYamlForm(content, sourceLabel) {
  let raw;
  try {
    raw = yaml2.load(content);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Gagal membaca YAML di ${sourceLabel}: ${msg}`);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`Isi ${sourceLabel} harus berupa objek YAML yang valid.`);
  }
  const parsed = YamlFormConfigSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".") || "root"}: ${i.message}`).join("; ");
    throw new Error(`Konfigurasi form tidak valid di ${sourceLabel}: ${issues}`);
  }
  const data = parsed.data;
  const preset = data.preset && data.preset.length > 0 ? data.preset : null;
  const domains = data.domains ?? [];
  const modules = data.modules ?? [];
  if (domains.length === 0 && !preset) {
    throw new Error(
      `Konfigurasi YAML ${sourceLabel} harus mengisi minimal satu item di "domains" atau menentukan "preset".`
    );
  }
  const rawOutDir = data.out_dir ?? data.outDir;
  const rawPrdPath = data.prd_path ?? data.prdPath;
  return {
    format: "yaml",
    preset,
    domains,
    modules,
    outDir: rawOutDir ? normalizeOutDir(rawOutDir) : void 0,
    prdPath: rawPrdPath
  };
}
function parseFormConfig(filePath, content) {
  const lower = filePath.toLowerCase();
  const isMd = lower.endsWith(".md") || lower.endsWith(".markdown") || content.includes("dev-playbook-form:md");
  if (isMd) {
    return parseMarkdownForm(content, filePath);
  }
  return parseYamlForm(content, filePath);
}

// cli/src/core/web-form.ts
function buildCatalogPayload(catalog) {
  const sections = [];
  let sectionIdx = 1;
  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groupNames = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
    const groups = [];
    for (const group of groupNames) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group).map((m) => ({
        id: m.frontmatter.id,
        domain: m.frontmatter.domain,
        group: m.frontmatter.group,
        title: m.frontmatter.title,
        description: m.frontmatter.description,
        order: m.frontmatter.order,
        provides: [...m.frontmatter.provides],
        requires: [...m.frontmatter.requires],
        conflicts: [...m.frontmatter.conflicts],
        auto_include: [...m.frontmatter.auto_include]
      }));
      if (mods.length === 0) continue;
      groups.push({
        key: `${domain}/${group}`,
        domain,
        group,
        title: groupMeta.title,
        description: groupMeta.description,
        multiple: groupMeta.multiple,
        modules: mods
      });
    }
    if (groups.length === 0) continue;
    sections.push({
      index: String(sectionIdx).padStart(2, "0"),
      domain,
      label: domainMeta.label,
      hint: domainMeta.hint,
      description: domainMeta.description,
      guideFile: domainMeta.guideFile,
      groups
    });
    sectionIdx += 1;
  }
  const allModules = catalog.modules.map((m) => ({
    id: m.frontmatter.id,
    domain: m.frontmatter.domain,
    group: m.frontmatter.group,
    title: m.frontmatter.title,
    description: m.frontmatter.description,
    order: m.frontmatter.order,
    provides: [...m.frontmatter.provides],
    requires: [...m.frontmatter.requires],
    conflicts: [...m.frontmatter.conflicts],
    auto_include: [...m.frontmatter.auto_include]
  }));
  return {
    version: catalog.version,
    repoUrl: "https://github.com/Ardiyanto24/dev-playbook",
    cliPrefix: "pnpm dlx github:Ardiyanto24/dev-playbook",
    domains: DOMAINS,
    domainGuideFiles: { ...DOMAIN_GUIDE_FILES },
    domainMeta: DOMAIN_META,
    capabilityLabels: CAPABILITY_LABELS,
    presets: catalog.presets.map((p) => ({
      id: p.config.id,
      title: p.config.title,
      description: p.config.description,
      domains: [...p.config.domains],
      modules: [...p.config.modules]
    })),
    sections,
    allModules
  };
}
function safeJsonForScriptTag(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}
function generateWebFormHtml(catalog) {
  const payload = buildCatalogPayload(catalog);
  const embeddedJson = safeJsonForScriptTag(payload);
  const moduleCount = catalog.modules.length;
  const presetCount = catalog.presets.length;
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>dev-playbook | Formulir Pemilihan Standar Proyek</title>
  <meta name="description" content="Formulir interaktif dan bahan diskusi arsitektur untuk memilih kombinasi aturan dev-playbook lintas Frontend, Backend, Database, Git, dan Ops.">
  <style>
    :root {
      color-scheme: light;
      --paper: #FAF8F4;
      --surface: #FFFFFF;
      --tint: #F2EFE9;
      --ink: #171614;
      --muted: #57534E;
      --border: #847D73;
      --rule: #DFD9CE;
      --accent: #A63A17;
      --accent-hover: #8C3012;
      --accent-ink: #FFFFFF;
      --accent-soft: #FBF0EC;
      --ok-bg: #EDF7F0;
      --ok-ink: #166534;
      --err-bg: #FDF2F0;
      --err-ink: #991B1B;
      --warn-bg: #FEF7E6;
      --warn-ink: #854D0E;
      --font-serif: "Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif;
      --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --font-mono: ui-monospace, "Cascadia Code", "SFMono-Regular", Consolas, monospace;
      --radius-sm: 4px;
      --radius-md: 8px;
      --shadow-lift: 0 8px 24px rgba(23, 22, 20, 0.08);
    }

    [data-theme="dark"] {
      color-scheme: dark;
      --paper: #141413;
      --surface: #1E1D1B;
      --tint: #272522;
      --ink: #F4F1EA;
      --muted: #B5AFA6;
      --border: #787269;
      --rule: #35322D;
      --accent: #F07D54;
      --accent-hover: #F59673;
      --accent-ink: #141413;
      --accent-soft: #2D1D17;
      --ok-bg: #14261B;
      --ok-ink: #6EE7A0;
      --err-bg: #2B1615;
      --err-ink: #FCA5A5;
      --warn-bg: #2A2111;
      --warn-ink: #FCD34D;
      --shadow-lift: 0 10px 28px rgba(0, 0, 0, 0.45);
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      background: var(--paper);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 16px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }

    /* Base interactive affordances (R-39) */
    a[href],
    button:not(:disabled),
    summary,
    select:not(:disabled),
    label[for],
    label:has(input:not(:disabled)),
    input[type="checkbox"]:not(:disabled),
    input[type="radio"]:not(:disabled) {
      cursor: pointer;
    }

    button:disabled,
    input:disabled,
    select:disabled,
    label:has(input:disabled) {
      cursor: not-allowed;
    }

    :focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .skip-link {
      position: absolute;
      left: -9999px;
      top: 0;
      background: var(--accent);
      color: var(--accent-ink);
      padding: 12px 16px;
      font-weight: 600;
      z-index: 100;
      text-decoration: none;
    }

    .skip-link:focus {
      left: 12px;
      top: 12px;
      border-radius: var(--radius-sm);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .container {
      width: 100%;
      max-width: 1260px;
      margin: 0 auto;
      padding: 0 24px;
    }

    /* Masthead */
    .masthead {
      border-bottom: 1px solid var(--rule);
      background: var(--paper);
    }

    .masthead-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-height: 64px;
      flex-wrap: wrap;
      padding: 10px 0;
    }

    .brand {
      display: flex;
      align-items: baseline;
      gap: 12px;
      flex-wrap: wrap;
    }

    .brand-mark {
      font-family: var(--font-serif);
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.01em;
    }

    .brand-meta {
      font-size: 0.875rem;
      color: var(--muted);
    }

    .masthead-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .nav-link {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 12px;
      color: var(--ink);
      text-decoration: none;
      font-size: 0.925rem;
      font-weight: 500;
      border-radius: var(--radius-sm);
      border: 1px solid transparent;
    }

    .nav-link:hover {
      border-color: var(--rule);
      background: var(--tint);
    }

    .btn-ghost,
    .btn-secondary,
    .btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 44px;
      padding: 10px 16px;
      border-radius: var(--radius-sm);
      font-family: var(--font-sans);
      font-size: 0.925rem;
      font-weight: 600;
      line-height: 1.2;
      text-decoration: none;
      transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
    }

    .btn-ghost {
      background: transparent;
      color: var(--ink);
      border: 1px solid var(--border);
    }

    .btn-ghost:hover:not(:disabled) {
      background: var(--tint);
      border-color: var(--ink);
    }

    .btn-ghost:active:not(:disabled) {
      background: var(--rule);
    }

    .btn-secondary {
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--border);
    }

    .btn-secondary:hover:not(:disabled) {
      background: var(--tint);
      border-color: var(--ink);
    }

    .btn-secondary:active:not(:disabled) {
      background: var(--rule);
    }

    .btn-primary {
      background: var(--accent);
      color: var(--accent-ink);
      border: 1px solid var(--accent);
    }

    .btn-primary:hover:not(:disabled) {
      background: var(--accent-hover);
      border-color: var(--accent-hover);
    }

    .btn-primary:active:not(:disabled) {
      opacity: 0.92;
    }

    .btn-primary:disabled,
    .btn-secondary:disabled,
    .btn-ghost:disabled {
      opacity: 0.55;
    }

    /* Editorial Intro Band */
    .intro-band {
      padding: 36px 0 28px;
      border-bottom: 1px solid var(--rule);
    }

    .intro-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: 32px;
      align-items: start;
    }

    h1 {
      margin: 0 0 12px;
      font-family: var(--font-serif);
      font-size: clamp(1.75rem, 2.8vw, 2.5rem);
      line-height: 1.18;
      letter-spacing: -0.02em;
      color: var(--ink);
    }

    .intro-lead {
      margin: 0 0 18px;
      color: var(--muted);
      font-size: 1rem;
      max-width: 60ch;
    }

    .preset-strip-label {
      margin: 0 0 10px;
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--ink);
    }

    .preset-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .preset-btn {
      display: inline-flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      min-height: 44px;
      padding: 8px 12px;
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-family: var(--font-sans);
      font-size: 0.875rem;
      text-align: left;
      transition: background-color 120ms ease, border-color 120ms ease;
    }

    .preset-btn:hover {
      background: var(--tint);
      border-color: var(--ink);
    }

    .preset-btn[aria-pressed="true"] {
      background: var(--accent-soft);
      border-color: var(--accent);
      box-shadow: inset 3px 0 0 var(--accent);
    }

    .preset-btn-title {
      font-weight: 700;
      color: var(--ink);
    }

    .preset-btn-sub {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--muted);
    }

    /* Project Settings Box */
    .settings-box {
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--radius-md);
      padding: 18px 20px;
    }

    .settings-box-title {
      margin: 0 0 14px;
      font-family: var(--font-serif);
      font-size: 1.05rem;
      color: var(--ink);
    }

    .field-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .field label {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--ink);
    }

    .text-input,
    .notes-textarea {
      width: 100%;
      min-height: 44px;
      padding: 9px 12px;
      background: var(--paper);
      color: var(--ink);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-family: var(--font-mono);
      font-size: 0.875rem;
    }

    .notes-textarea {
      font-family: var(--font-sans);
      min-height: 96px;
      resize: vertical;
      line-height: 1.5;
    }

    .settings-actions {
      margin-top: 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .settings-note {
      font-size: 0.82rem;
      color: var(--muted);
      margin: 0;
    }

    /* Domain Control Bar */
    .domain-bar {
      padding: 18px 0;
      border-bottom: 1px solid var(--rule);
      background: var(--tint);
    }

    .domain-bar-inner {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .domain-bar-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .domain-bar-title {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--ink);
    }

    .domain-toggles {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .domain-toggle {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 8px 14px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--ink);
    }

    .domain-toggle:has(input:checked) {
      border-color: var(--accent);
      background: var(--accent-soft);
    }

    .domain-toggle input {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      margin: 0;
    }

    .domain-toggle-file {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      font-weight: 500;
      color: var(--muted);
    }

    .section-jumps {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .jump-link {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 8px 10px;
      color: var(--accent);
      text-decoration: underline;
      text-underline-offset: 3px;
      font-size: 0.875rem;
      font-weight: 600;
    }

    .jump-link:hover {
      background: var(--surface);
      border-radius: var(--radius-sm);
    }

    /* Main Workspace Grid */
    .workspace {
      padding: 28px 0 88px;
      display: grid;
      grid-template-columns: minmax(0, 1.65fr) minmax(320px, 0.95fr);
      gap: 32px;
      align-items: start;
    }

    /* Search & Filter Toolbar */
    .filter-bar {
      display: flex;
      align-items: flex-end;
      gap: 14px;
      flex-wrap: wrap;
      margin-bottom: 24px;
      padding-bottom: 18px;
      border-bottom: 1px solid var(--rule);
    }

    .search-field {
      flex: 1 1 260px;
      min-width: 0;
    }

    .search-input {
      width: 100%;
      min-height: 44px;
      padding: 9px 12px;
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-family: var(--font-sans);
      font-size: 0.95rem;
    }

    .compat-filter-label {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: var(--surface);
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--ink);
    }

    .compat-filter-label input {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      margin: 0;
    }

    .filter-count {
      font-size: 0.85rem;
      color: var(--muted);
      margin: 0;
      width: 100%;
    }

    /* Domain Sections */
    .spec-section {
      margin-bottom: 36px;
      padding-top: 8px;
    }

    .spec-section-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding-bottom: 10px;
      border-bottom: 2px solid var(--ink);
      margin-bottom: 14px;
    }

    .spec-section-title {
      margin: 0;
      font-family: var(--font-serif);
      font-size: clamp(1.3rem, 2vw, 1.55rem);
      color: var(--ink);
      display: flex;
      align-items: baseline;
      gap: 10px;
    }

    .spec-index {
      font-family: var(--font-mono);
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--accent);
    }

    .spec-core-note {
      font-size: 0.85rem;
      color: var(--muted);
      margin: 0 0 18px;
    }

    .group-block {
      margin-bottom: 24px;
    }

    .group-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }

    .group-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: var(--ink);
    }

    .group-controls {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .group-mode {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--muted);
    }

    .group-clear {
      display: inline-flex;
      align-items: center;
      background: transparent;
      border: 1px solid transparent;
      color: var(--accent);
      font-size: 0.82rem;
      font-weight: 600;
      padding: 8px 10px;
      min-height: 44px;
      border-radius: var(--radius-sm);
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    .group-clear:hover {
      background: var(--tint);
      border-color: var(--rule);
    }

    .group-desc {
      margin: 0 0 12px;
      font-size: 0.875rem;
      color: var(--muted);
    }

    .option-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .option-card {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 11px;
      padding: 12px 14px;
      min-height: 44px;
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--radius-sm);
      transition: border-color 120ms ease, background-color 120ms ease;
      min-width: 0;
    }

    .option-card:hover:not(.is-disabled) {
      border-color: var(--border);
      background: var(--tint);
    }

    .option-card.is-selected {
      border-color: var(--accent);
      background: var(--accent-soft);
      box-shadow: inset 3px 0 0 var(--accent);
    }

    .option-card.is-auto {
      border-color: var(--ok-ink);
      background: var(--ok-bg);
    }

    .option-card.is-disabled {
      opacity: 0.62;
      background: var(--tint);
      border-style: dashed;
    }

    .option-card input {
      flex: 0 0 auto;
      width: 19px;
      height: 19px;
      margin: 2px 0 0;
      accent-color: var(--accent);
    }

    .option-body {
      min-width: 0;
      flex: 1 1 auto;
    }

    .option-title {
      display: block;
      font-size: 0.94rem;
      font-weight: 700;
      color: var(--ink);
      line-height: 1.3;
    }

    .option-id {
      display: block;
      margin-top: 2px;
      font-family: var(--font-mono);
      font-size: 0.76rem;
      color: var(--muted);
      word-break: break-word;
    }

    .option-desc {
      display: block;
      margin-top: 5px;
      font-size: 0.84rem;
      color: var(--muted);
      line-height: 1.45;
    }

    .option-note {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 7px;
      border-radius: var(--radius-sm);
      font-size: 0.76rem;
      font-weight: 600;
      line-height: 1.35;
    }

    .option-note-req {
      background: var(--warn-bg);
      color: var(--warn-ink);
    }

    .option-note-auto {
      background: var(--ok-bg);
      color: var(--ok-ink);
    }

    .option-note-err {
      background: var(--err-bg);
      color: var(--err-ink);
    }

    /* Team Notes Section */
    .notes-section {
      margin-top: 28px;
      padding: 20px;
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--radius-md);
    }

    .notes-section h2 {
      margin: 0 0 6px;
      font-family: var(--font-serif);
      font-size: 1.15rem;
    }

    .notes-section p {
      margin: 0 0 12px;
      font-size: 0.875rem;
      color: var(--muted);
    }

    /* Empty State (R-27) */
    .empty-state {
      padding: 28px 24px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      margin-bottom: 24px;
    }

    .empty-state h2 {
      margin: 0 0 8px;
      font-family: var(--font-serif);
      font-size: 1.2rem;
    }

    .empty-state p {
      margin: 0 0 16px;
      color: var(--muted);
    }

    /* Right Sticky Ledger Panel */
    .ledger {
      position: sticky;
      top: 20px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 20px;
      box-shadow: var(--shadow-lift);
    }

    .ledger-title {
      margin: 0 0 4px;
      font-family: var(--font-serif);
      font-size: 1.25rem;
      color: var(--ink);
    }

    .ledger-sub {
      margin: 0 0 16px;
      font-size: 0.85rem;
      color: var(--muted);
    }

    .status-box {
      padding: 12px 14px;
      border-radius: var(--radius-sm);
      margin-bottom: 16px;
      font-size: 0.875rem;
    }

    .status-ok {
      background: var(--ok-bg);
      color: var(--ok-ink);
      border: 1px solid var(--ok-ink);
    }

    .status-err {
      background: var(--err-bg);
      color: var(--err-ink);
      border: 1px solid var(--err-ink);
    }

    .status-warn {
      background: var(--warn-bg);
      color: var(--warn-ink);
      border: 1px solid var(--warn-ink);
    }

    .status-box strong {
      display: block;
      margin-bottom: 4px;
    }

    .status-list {
      margin: 6px 0 0;
      padding-left: 18px;
    }

    .status-list li {
      margin-bottom: 4px;
    }

    .counts-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 16px;
    }

    .count-cell {
      padding: 10px;
      background: var(--tint);
      border-radius: var(--radius-sm);
      border: 1px solid var(--rule);
    }

    .count-num {
      display: block;
      font-family: var(--font-mono);
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--ink);
    }

    .count-label {
      display: block;
      font-size: 0.76rem;
      color: var(--muted);
    }

    .ledger-block {
      margin-bottom: 16px;
      padding-top: 12px;
      border-top: 1px solid var(--rule);
    }

    .ledger-block h3 {
      margin: 0 0 8px;
      font-size: 0.86rem;
      font-weight: 700;
      color: var(--ink);
    }

    .file-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .file-list li {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      color: var(--ink);
      word-break: break-word;
    }

    .file-tag {
      font-family: var(--font-sans);
      font-size: 0.74rem;
      color: var(--muted);
      margin-left: 6px;
    }

    .cli-preview {
      margin: 0 0 10px;
      padding: 10px 12px;
      background: var(--paper);
      border: 1px solid var(--rule);
      border-radius: var(--radius-sm);
      font-family: var(--font-mono);
      font-size: 0.78rem;
      line-height: 1.45;
      color: var(--ink);
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 132px;
    }

    .export-stack {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .export-stack button {
      width: 100%;
    }

    .feedback-line {
      min-height: 22px;
      margin: 8px 0 0;
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--ok-ink);
    }

    details.selected-details summary {
      display: flex;
      align-items: center;
      min-height: 44px;
      font-size: 0.86rem;
      font-weight: 700;
      color: var(--ink);
      padding: 8px 0;
    }

    .selected-chip-list {
      margin: 8px 0 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-height: 180px;
      overflow-y: auto;
    }

    .selected-chip-list li {
      font-family: var(--font-mono);
      font-size: 0.76rem;
      color: var(--muted);
      word-break: break-word;
    }

    /* Mobile Bottom Summary Bar */
    .mobile-bar {
      display: none;
    }

    /* Footer */
    .site-footer {
      border-top: 1px solid var(--rule);
      padding: 20px 0 28px;
      font-size: 0.85rem;
      color: var(--muted);
    }

    .footer-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .footer-inner a {
      color: var(--accent);
      font-weight: 600;
      text-underline-offset: 2px;
    }

    /* Tablet Breakpoint (2nd layout state) */
    @media (max-width: 1079px) {
      .intro-grid {
        grid-template-columns: 1fr;
        gap: 20px;
      }

      .workspace {
        grid-template-columns: 1fr;
        padding-bottom: 104px;
      }

      .ledger {
        position: static;
      }

      .desktop-only-link {
        display: none;
      }

      .mobile-bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
        background: var(--surface);
        border-top: 1px solid var(--border);
        box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.1);
        z-index: 50;
      }

      .mobile-bar-text {
        font-size: 0.86rem;
        font-weight: 600;
        color: var(--ink);
      }

      .site-footer {
        padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px));
      }
    }

    /* Phone Breakpoint (3rd layout state) */
    @media (max-width: 639px) {
      .container {
        padding: 0 16px;
      }

      .intro-band {
        padding: 22px 0 20px;
      }

      .field-grid,
      .option-grid {
        grid-template-columns: 1fr;
      }

      .counts-row {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .preset-btn {
        width: 100%;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      html {
        scroll-behavior: auto;
      }
      *, *::before, *::after {
        transition: none !important;
      }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#form-main">Lompat ke formulir pemilihan</a>

  <header class="masthead">
    <div class="container masthead-inner">
      <div class="brand">
        <span class="brand-mark">dev-playbook</span>
        <span class="brand-meta">Katalog v${catalog.version} \xB7 ${moduleCount} modul \xB7 ${presetCount} preset</span>
      </div>
      <div class="masthead-actions">
        <a class="nav-link" href="https://github.com/Ardiyanto24/dev-playbook" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a class="nav-link desktop-only-link" href="#summary-panel">Ringkasan &amp; Unduh</a>
        <button id="theme-toggle" type="button" class="btn-ghost" aria-pressed="false">Mode Gelap</button>
      </div>
    </div>
  </header>

  <section class="intro-band" aria-labelledby="page-title">
    <div class="container intro-grid">
      <div>
        <h1 id="page-title">Formulir Kombinasi Standar Proyek</h1>
        <p class="intro-lead">
          Pilih kombinasi arsitektur, stack, dan alur kerja untuk proyek baru. Gunakan hasil formulir ini sebagai bahan diskusi tim atau AI coding agent sebelum menjalankan kompilasi panduan.
        </p>
        <p class="preset-strip-label">Mulai cepat dari preset (lalu ubah seperlunya):</p>
        <div id="preset-row" class="preset-row" role="group" aria-label="Pilihan preset cepat"></div>
      </div>

      <div class="settings-box">
        <h2 class="settings-box-title">Pengaturan Proyek</h2>
        <div class="field-grid">
          <div class="field">
            <label for="input-outdir">Folder output guide</label>
            <input id="input-outdir" class="text-input" type="text" value="docs/guide" autocomplete="off">
          </div>
          <div class="field">
            <label for="input-prdpath">Path PRD / Spec</label>
            <input id="input-prdpath" class="text-input" type="text" value="docs/PRD.md" autocomplete="off">
          </div>
        </div>
        <div class="settings-actions">
          <p class="settings-note">Nilai ini masuk ke PLAYBOOK_FORM.md, YAML, dan AGENTS.md.</p>
          <button id="btn-reset" type="button" class="btn-ghost">Kosongkan Pilihan</button>
        </div>
      </div>
    </div>
  </section>

  <nav class="domain-bar" aria-label="Domain panduan aktif">
    <div class="container domain-bar-inner">
      <div class="domain-bar-top">
        <p class="domain-bar-title">Domain Aktif (tentukan file *_GUIDE.md yang akan dibuat):</p>
        <div id="section-jumps" class="section-jumps"></div>
      </div>
      <div id="domain-toggles" class="domain-toggles"></div>
    </div>
  </nav>

  <div class="container workspace">
    <main id="form-main">
      <div class="filter-bar">
        <div class="field search-field">
          <label for="module-search">Cari modul atau teknologi</label>
          <input id="module-search" class="search-input" type="search" placeholder="Contoh: echo, prisma, supabase, bff, caddy, docker">
        </div>
        <label class="compat-filter-label" for="toggle-compatible-only">
          <input id="toggle-compatible-only" type="checkbox">
          <span>Sembunyikan opsi yang tidak kompatibel</span>
        </label>
        <p id="filter-count" class="filter-count" aria-live="polite"></p>
      </div>

      <div id="form-sections"></div>

      <section class="notes-section" aria-labelledby="notes-heading">
        <h2 id="notes-heading">Catatan Diskusi Tim (Opsional)</h2>
        <p>Tuliskan alasan pemilihan stack atau pengecualian khusus. Catatan ini otomatis ikut masuk ke file PLAYBOOK_FORM.md yang Anda unduh.</p>
        <div class="field">
          <label for="team-notes">Ringkasan keputusan arsitektur</label>
          <textarea id="team-notes" class="notes-textarea" placeholder="Contoh: Pilih SQLite lokal untuk fase MVP agar deploy 1 VPS sederhana, lalu migrasi ke Postgres di fase berikutnya."></textarea>
        </div>
      </section>
    </main>

    <aside id="summary-panel" class="ledger" aria-labelledby="ledger-heading">
      <h2 id="ledger-heading" class="ledger-title">Ringkasan Kombinasi</h2>
      <p id="ledger-preset-label" class="ledger-sub">Konfigurasi custom</p>

      <div id="status-box" class="status-box status-ok" role="status" aria-live="polite"></div>

      <div class="counts-row" aria-label="Statistik modul aktif">
        <div class="count-cell">
          <span id="count-selected" class="count-num">0</span>
          <span class="count-label">Dipilih</span>
        </div>
        <div class="count-cell">
          <span id="count-auto" class="count-num">0</span>
          <span class="count-label">Otomatis</span>
        </div>
        <div class="count-cell">
          <span id="count-total" class="count-num">0</span>
          <span class="count-label">Total aktif</span>
        </div>
      </div>

      <div class="ledger-block">
        <h3>File yang Akan Dihasilkan</h3>
        <ul id="output-files" class="file-list"></ul>
      </div>

      <div class="ledger-block">
        <h3>Perintah CLI Langsung</h3>
        <pre id="cli-preview" class="cli-preview"></pre>
        <div class="export-stack">
          <button id="btn-download-md" type="button" class="btn-primary">Unduh PLAYBOOK_FORM.md</button>
          <button id="btn-download-yaml" type="button" class="btn-secondary">Unduh playbook.form.yaml</button>
          <button id="btn-copy-cli" type="button" class="btn-ghost">Salin Perintah CLI</button>
        </div>
        <p id="export-feedback" class="feedback-line" role="status" aria-live="polite"></p>
      </div>

      <div class="ledger-block">
        <details class="selected-details">
          <summary id="details-summary">Lihat daftar modul aktif</summary>
          <ul id="selected-module-list" class="selected-chip-list"></ul>
        </details>
      </div>
    </aside>
  </div>

  <div class="mobile-bar" role="region" aria-label="Ringkasan cepat">
    <span id="mobile-bar-text" class="mobile-bar-text">0 modul dipilih</span>
    <a class="btn-primary" href="#summary-panel">Lihat &amp; Unduh</a>
  </div>

  <footer class="site-footer">
    <div class="container footer-inner">
      <span>dev-playbook v${catalog.version} (${moduleCount} modul tervalidasi)</span>
      <span>
        Jalankan lokal atau lewat CLI:
        <a href="https://github.com/Ardiyanto24/dev-playbook#readme" target="_blank" rel="noopener noreferrer">Dokumentasi README</a>
      </span>
    </div>
  </footer>

  <script id="catalog-data" type="application/json">${embeddedJson}</script>
  <script>
    (function () {
      "use strict";

      const dataEl = document.getElementById("catalog-data");
      const CATALOG = JSON.parse(dataEl.textContent || "{}");
      const MODULE_MAP = new Map(CATALOG.allModules.map((m) => [m.id, m]));

      const state = {
        activeDomains: new Set(CATALOG.domains),
        selected: new Set(),
        presetId: null,
        outDir: "docs/guide",
        prdPath: "docs/PRD.md",
        search: "",
        compatibleOnly: false,
        notes: "",
      };

      // Theme management (works in both light & dark, safe on file://)
      const themeToggle = document.getElementById("theme-toggle");
      function applyTheme(theme) {
        const isDark = theme === "dark";
        document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
        themeToggle.setAttribute("aria-pressed", String(isDark));
        themeToggle.textContent = isDark ? "Mode Terang" : "Mode Gelap";
        try {
          window.localStorage.setItem("dev-playbook-theme", isDark ? "dark" : "light");
        } catch (_err) {
          // Ignore storage restrictions on private/file origins
        }
      }

      let initialTheme = "light";
      try {
        const saved = window.localStorage.getItem("dev-playbook-theme");
        if (saved === "dark" || saved === "light") {
          initialTheme = saved;
        } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
          initialTheme = "dark";
        }
      } catch (_err) {
        initialTheme = "light";
      }
      applyTheme(initialTheme);

      themeToggle.addEventListener("click", function () {
        const current = document.documentElement.getAttribute("data-theme");
        applyTheme(current === "dark" ? "light" : "dark");
      });

      function escapeHtml(str) {
        return String(str)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function normalizeOutDir(raw) {
        const cleaned = String(raw || "docs/guide")
          .trim()
          .replace(/\\\\/g, "/")
          .replace(/^\\.\\//, "")
          .replace(/\\/+$/, "");
        return cleaned || "docs/guide";
      }

      function formatReqLabel(ref) {
        return CATALOG.capabilityLabels[ref] || ref;
      }

      function shouldShowBridges(activeDomainsSet) {
        let count = 0;
        if (activeDomainsSet.has("frontend")) count += 1;
        if (activeDomainsSet.has("backend")) count += 1;
        if (activeDomainsSet.has("database")) count += 1;
        return count >= 2;
      }

      function resolveSelection(activeDomainsSet, selectedIds) {
        const activeDomains = CATALOG.domains.filter((d) => activeDomainsSet.has(d));
        const activeSet = new Set(activeDomains);
        const resolvedSet = new Set();
        const coreIds = [];
        const autoIncludedIds = [];
        const errors = [];

        for (const domain of activeDomains) {
          const coreId = domain + "/_core";
          if (MODULE_MAP.has(coreId)) {
            resolvedSet.add(coreId);
            coreIds.push(coreId);
          }
        }

        const cleanSelected = [];
        for (const id of selectedIds) {
          const mod = MODULE_MAP.get(id);
          if (!mod) continue;
          if (mod.domain !== "bridge" && !activeSet.has(mod.domain)) continue;
          if (mod.domain === "bridge" && !shouldShowBridges(activeSet)) continue;
          cleanSelected.push(id);
          resolvedSet.add(id);
        }

        const hasBridge = Array.from(resolvedSet).some((id) => {
          const mod = MODULE_MAP.get(id);
          return mod && mod.domain === "bridge";
        });
        if (hasBridge && MODULE_MAP.has("bridges/conventions/_core")) {
          if (!resolvedSet.has("bridges/conventions/_core")) {
            resolvedSet.add("bridges/conventions/_core");
            coreIds.push("bridges/conventions/_core");
          }
        }

        for (let pass = 0; pass < 5; pass += 1) {
          let added = false;
          for (const id of Array.from(resolvedSet)) {
            const mod = MODULE_MAP.get(id);
            if (!mod) continue;
            for (const targetId of mod.auto_include) {
              if (resolvedSet.has(targetId)) continue;
              const target = MODULE_MAP.get(targetId);
              if (!target) continue;
              if (target.domain !== "bridge" && !activeSet.has(target.domain)) continue;
              resolvedSet.add(targetId);
              autoIncludedIds.push(targetId);
              added = true;
            }
          }
          if (!added) break;
        }

        const resolvedMods = Array.from(resolvedSet)
          .map((id) => MODULE_MAP.get(id))
          .filter(Boolean);

        const provided = new Set();
        for (const mod of resolvedMods) {
          provided.add(mod.id);
          for (const cap of mod.provides) {
            provided.add(cap);
          }
        }

        const seenConflict = new Set();
        for (const mod of resolvedMods) {
          for (const conflictRef of mod.conflicts) {
            if (!provided.has(conflictRef)) continue;
            const offenders = resolvedMods.filter(
              (other) =>
                other.id !== mod.id &&
                (other.id === conflictRef || other.provides.includes(conflictRef)),
            );
            for (const offender of offenders) {
              const pairKey = [mod.id, offender.id].sort().join("::");
              if (seenConflict.has(pairKey)) continue;
              seenConflict.add(pairKey);
              errors.push(
                "Konflik: " + mod.title + " (" + mod.id + ") tidak dapat digabung dengan " + offender.title + " (" + offender.id + ").",
              );
            }
          }

          for (const reqRef of mod.requires) {
            if (!provided.has(reqRef)) {
              errors.push(
                "Syarat belum terpenuhi: " + mod.title + " membutuhkan " + formatReqLabel(reqRef) + ".",
              );
            }
          }
        }

        return {
          ok: errors.length === 0 && activeDomains.length > 0,
          activeDomains,
          selected: cleanSelected,
          coreIds,
          autoIncludedIds,
          resolvedIds: Array.from(resolvedSet).sort(),
          resolvedSet,
          provided,
          errors,
        };
      }

      function getCandidateBlockReason(candidate, group, currentResolution) {
        if (state.selected.has(candidate.id)) return null;

        // For single-select groups, ignore peer selections in the same group because selecting replaces them
        const peerIds = new Set(group.multiple ? [] : group.modules.map((m) => m.id));
        const effectiveMods = Array.from(currentResolution.resolvedSet)
          .filter((id) => !peerIds.has(id))
          .map((id) => MODULE_MAP.get(id))
          .filter(Boolean);

        const effectiveProvided = new Set();
        for (const mod of effectiveMods) {
          effectiveProvided.add(mod.id);
          for (const cap of mod.provides) {
            effectiveProvided.add(cap);
          }
        }

        const candidateProvides = new Set([candidate.id, ...candidate.provides]);

        for (const conflictRef of candidate.conflicts) {
          if (effectiveProvided.has(conflictRef)) {
            const blocker = effectiveMods.find(
              (m) => m.id === conflictRef || m.provides.includes(conflictRef),
            );
            return "Konflik dengan " + (blocker ? blocker.title : conflictRef);
          }
        }

        for (const existing of effectiveMods) {
          for (const conflictRef of existing.conflicts) {
            if (candidateProvides.has(conflictRef)) {
              return "Konflik dengan " + existing.title;
            }
          }
        }

        for (const reqRef of candidate.requires) {
          const reqMod = MODULE_MAP.get(reqRef);
          if (reqMod) {
            // If the required module belongs to a disabled domain, block clearly
            if (reqMod.domain !== "bridge" && !state.activeDomains.has(reqMod.domain)) {
              return "Butuh domain " + reqMod.domain + " aktif (" + reqMod.title + ")";
            }
            // If user already chose a conflicting peer in that required module's group, show it
            const reqPeers = CATALOG.allModules.filter(
              (m) => m.domain === reqMod.domain && m.group === reqMod.group && m.id !== reqMod.id,
            );
            const chosenOther = reqPeers.find((p) => effectiveProvided.has(p.id));
            if (chosenOther) {
              return "Butuh " + reqMod.title + " (saat ini: " + chosenOther.title + ")";
            }
          } else {
            // Capability tag (e.g. lang:go, lang:node, db:postgres-like, fe:react, fe:bff-capable)
            const providers = CATALOG.allModules.filter((m) => m.provides.includes(reqRef));
            const providerGroups = new Set(providers.map((p) => p.domain + "/" + p.group));
            const hasChosenInProviderGroup = effectiveMods.some((m) =>
              providerGroups.has(m.domain + "/" + m.group),
            );
            if (hasChosenInProviderGroup && !effectiveProvided.has(reqRef)) {
              return "Khusus " + formatReqLabel(reqRef);
            }
            const providerDomains = new Set(providers.map((p) => p.domain));
            const anyDomainActive = Array.from(providerDomains).some(
              (d) => d === "bridge" || state.activeDomains.has(d),
            );
            if (providers.length > 0 && !anyDomainActive) {
              return "Khusus " + formatReqLabel(reqRef);
            }
          }
        }

        return null;
      }

      function buildMarkdownExport(resolution) {
        const outDir = normalizeOutDir(state.outDir);
        const prdPath = (state.prdPath || "docs/PRD.md").trim() || "docs/PRD.md";
        const activeSet = new Set(resolution.activeDomains);
        const selectedSet = new Set(resolution.selected);

        const lines = [
          "<!-- dev-playbook-form:md | catalog v" + CATALOG.version + " -->",
          "<!-- Dihasilkan melalui Web Form dev-playbook (" + CATALOG.allModules.length + " modul, " + CATALOG.presets.length + " preset). -->",
          "",
          "# Formulir Pemilihan Standar Proyek (\`dev-playbook\`)",
          "",
          "Gunakan dokumen ini sebagai **bahan diskusi arsitektur awal** bersama tim atau AI coding agent sebelum mengompilasi panduan proyek.",
          "",
          "## Cara Menggunakan Formulir Ini",
          "",
          "1. Periksa opsi bertanda \`- [x]\` di bawah dan ubah bila ada penyesuaian saat diskusi.",
          "2. Uji kompatibilitas dan pratinjau file yang akan dibuat:",
          "   \`\`\`bash",
          "   " + CATALOG.cliPrefix + " init --config PLAYBOOK_FORM.md --dry-run",
          "   \`\`\`",
          "3. Hasilkan panduan ke repositori proyek:",
          "   \`\`\`bash",
          "   " + CATALOG.cliPrefix + " init --config PLAYBOOK_FORM.md",
          "   \`\`\`",
          "",
          "---",
          "",
          "## Pengaturan Proyek",
          "",
          "- out_dir: \`" + outDir + "\`",
          "- prd_path: \`" + prdPath + "\`",
          "- preset: \`" + (state.presetId || "") + "\`",
          "",
          "---",
          "",
          "## Domain Aktif",
          "",
        ];

        for (const domain of CATALOG.domains) {
          const meta = CATALOG.domainMeta[domain];
          const mark = activeSet.has(domain) ? "x" : " ";
          lines.push("- [" + mark + "] \`" + domain + "\` **" + meta.label + "** (" + meta.hint + "): " + meta.description);
        }

        for (const section of CATALOG.sections) {
          lines.push("", "---", "", "## " + Number(section.index) + ". " + section.label, "");
          if (section.domain === "bridge") {
            lines.push("Pilih bagian ini jika proyek memakai minimal 2 domain inti (\`frontend\`, \`backend\`, \`database\`).");
          } else {
            lines.push("Modul wajib \`" + section.domain + "/_core\` otomatis ikut saat domain \`" + section.domain + "\` aktif. Output: \`" + section.guideFile + "\`.");
          }

          for (const group of section.groups) {
            const modeLabel = group.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
            lines.push("", "### " + group.title + " (" + modeLabel + ")", "", group.description, "");
            for (const mod of group.modules) {
              const mark = selectedSet.has(mod.id) ? "x" : " ";
              const notes = [];
              if (mod.requires.length > 0) {
                notes.push("Syarat: " + mod.requires.map(formatReqLabel).join(", "));
              }
              if (mod.auto_include.length > 0) {
                notes.push("Otomatis tambah: " + mod.auto_include.map((id) => "\`" + id + "\`").join(", "));
              }
              const suffix = notes.length > 0 ? " *(" + notes.join(" | ") + ")*" : "";
              lines.push("- [" + mark + "] \`" + mod.id + "\` **" + mod.title + "**: " + mod.description + suffix);
            }
          }
        }

        lines.push("", "---", "", "## Catatan Diskusi Tim (Opsional)", "");
        if (state.notes.trim()) {
          lines.push(state.notes.trim());
        } else {
          lines.push("- Alasan pemilihan stack utama:");
          lines.push("- Pengecualian atau catatan khusus untuk \`AGENTS.md\`:");
        }
        lines.push("");
        return lines.join("\\n");
      }

      function buildYamlExport(resolution) {
        const outDir = normalizeOutDir(state.outDir);
        const prdPath = (state.prdPath || "docs/PRD.md").trim() || "docs/PRD.md";
        const activeSet = new Set(resolution.activeDomains);
        const selectedSet = new Set(resolution.selected);

        const lines = [
          "# dev-playbook-form:yaml | catalog v" + CATALOG.version,
          "# Preview: " + CATALOG.cliPrefix + " init --config playbook.form.yaml --dry-run",
          "# Compile: " + CATALOG.cliPrefix + " init --config playbook.form.yaml",
          "",
          "out_dir: " + outDir,
          "prd_path: " + prdPath,
          "preset: " + (state.presetId ? state.presetId : "null"),
          "",
          "domains:",
        ];

        for (const domain of CATALOG.domains) {
          const prefix = activeSet.has(domain) ? "  - " : "  # - ";
          lines.push(prefix + domain + " # " + CATALOG.domainMeta[domain].hint);
        }

        lines.push("", "modules:");
        for (const section of CATALOG.sections) {
          lines.push("", "  # === " + section.label + " ===");
          for (const group of section.groups) {
            lines.push("  # " + group.title + " (" + (group.multiple ? "multi-select" : "pilih 1") + ")");
            for (const mod of group.modules) {
              const prefix = selectedSet.has(mod.id) ? "  - " : "  # - ";
              lines.push(prefix + mod.id + " # " + mod.title);
            }
          }
        }
        lines.push("");
        return lines.join("\\n");
      }

      function buildCliCommand(resolution) {
        const outDir = normalizeOutDir(state.outDir);
        const prdPath = (state.prdPath || "docs/PRD.md").trim() || "docs/PRD.md";
        const extraFlags = [];
        if (outDir !== "docs/guide") extraFlags.push("--out " + outDir);
        if (prdPath !== "docs/PRD.md") extraFlags.push("--prd " + prdPath);

        if (state.presetId) {
          const preset = CATALOG.presets.find((p) => p.id === state.presetId);
          if (preset) {
            const sameDomains =
              preset.domains.length === resolution.activeDomains.length &&
              preset.domains.every((d) => resolution.activeDomains.includes(d));
            const sameMods =
              preset.modules.length === resolution.selected.length &&
              preset.modules.every((m) => resolution.selected.includes(m));
            if (sameDomains && sameMods) {
              return [CATALOG.cliPrefix, "init", "--preset", preset.id, ...extraFlags, "--yes"].join(" ");
            }
          }
        }

        if (resolution.activeDomains.length === 0) {
          return "# Pilih minimal satu domain terlebih dahulu";
        }

        const parts = [
          CATALOG.cliPrefix,
          "init",
          "--domains",
          resolution.activeDomains.join(","),
        ];
        if (resolution.selected.length > 0) {
          parts.push("--modules", resolution.selected.join(","));
        }
        parts.push(...extraFlags, "--yes");
        return parts.join(" ");
      }

      function triggerDownload(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      function setFeedback(message) {
        const el = document.getElementById("export-feedback");
        el.textContent = message;
      }

      function applyPreset(presetId) {
        const preset = CATALOG.presets.find((p) => p.id === presetId);
        if (!preset) return;
        state.presetId = preset.id;
        state.activeDomains = new Set(preset.domains);
        state.selected = new Set(preset.modules);
        setFeedback("Preset " + preset.id + " diterapkan. Anda tetap dapat menyesuaikan opsi di bawah.");
        render();
      }

      function renderPresets() {
        const row = document.getElementById("preset-row");
        row.innerHTML = "";
        for (const preset of CATALOG.presets) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "preset-btn";
          btn.setAttribute("aria-pressed", String(state.presetId === preset.id));
          btn.innerHTML =
            '<span class="preset-btn-title">' +
            escapeHtml(preset.title) +
            '</span><span class="preset-btn-sub">' +
            escapeHtml(preset.id) +
            "</span>";
          btn.addEventListener("click", () => applyPreset(preset.id));
          row.appendChild(btn);
        }
      }

      function renderDomainBar(resolution) {
        const togglesEl = document.getElementById("domain-toggles");
        togglesEl.innerHTML = "";
        for (const domain of CATALOG.domains) {
          const meta = CATALOG.domainMeta[domain];
          const label = document.createElement("label");
          label.className = "domain-toggle";

          const input = document.createElement("input");
          input.type = "checkbox";
          input.checked = state.activeDomains.has(domain);
          input.addEventListener("change", () => {
            if (input.checked) {
              state.activeDomains.add(domain);
            } else {
              state.activeDomains.delete(domain);
            }
            state.presetId = null;
            render();
          });

          const text = document.createElement("span");
          text.textContent = meta.label;

          const file = document.createElement("span");
          file.className = "domain-toggle-file";
          file.textContent = meta.guideFile || "";

          label.appendChild(input);
          label.appendChild(text);
          label.appendChild(file);
          togglesEl.appendChild(label);
        }

        const jumpsEl = document.getElementById("section-jumps");
        jumpsEl.innerHTML = "";
        const showBridges = shouldShowBridges(state.activeDomains);
        for (const section of CATALOG.sections) {
          const visible =
            section.domain === "bridge"
              ? showBridges
              : state.activeDomains.has(section.domain);
          if (!visible) continue;
          const a = document.createElement("a");
          a.className = "jump-link";
          a.href = "#section-" + section.domain;
          a.textContent = section.index + " " + section.label;
          jumpsEl.appendChild(a);
        }
      }

      function renderSections(resolution) {
        const container = document.getElementById("form-sections");
        container.innerHTML = "";

        if (state.activeDomains.size === 0) {
          const empty = document.createElement("div");
          empty.className = "empty-state";
          empty.innerHTML =
            "<h2>Belum ada domain yang aktif</h2>" +
            "<p>Pilih minimal satu domain di bilah atas untuk menampilkan opsi modul yang tersedia.</p>";
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn-primary";
          btn.textContent = "Aktifkan Semua Domain";
          btn.addEventListener("click", () => {
            state.activeDomains = new Set(CATALOG.domains);
            render();
          });
          empty.appendChild(btn);
          container.appendChild(empty);
          document.getElementById("filter-count").textContent = "0 opsi ditampilkan (tidak ada domain aktif).";
          return;
        }

        const query = state.search.trim().toLowerCase();
        const showBridges = shouldShowBridges(state.activeDomains);
        const autoSet = new Set(resolution.autoIncludedIds);
        let visibleOptions = 0;
        let totalInActiveDomains = 0;

        for (const section of CATALOG.sections) {
          const sectionActive =
            section.domain === "bridge"
              ? showBridges
              : state.activeDomains.has(section.domain);
          if (!sectionActive) continue;

          const sectionEl = document.createElement("section");
          sectionEl.className = "spec-section";
          sectionEl.id = "section-" + section.domain;

          let sectionMatchCount = 0;
          const groupsFrag = document.createDocumentFragment();

          for (const group of section.groups) {
            const matchingModules = [];

            for (const mod of group.modules) {
              totalInActiveDomains += 1;
              const blockReason = getCandidateBlockReason(mod, group, resolution);
              const matchesSearch =
                !query ||
                mod.id.toLowerCase().includes(query) ||
                mod.title.toLowerCase().includes(query) ||
                mod.description.toLowerCase().includes(query) ||
                group.title.toLowerCase().includes(query);

              if (!matchesSearch) continue;
              if (state.compatibleOnly && blockReason && !state.selected.has(mod.id)) continue;

              matchingModules.push({ mod, blockReason });
            }

            if (matchingModules.length === 0) continue;
            sectionMatchCount += matchingModules.length;
            visibleOptions += matchingModules.length;

            const groupEl = document.createElement("div");
            groupEl.className = "group-block";

            const head = document.createElement("div");
            head.className = "group-head";

            const title = document.createElement("h3");
            title.className = "group-title";
            title.textContent = group.title;

            const controls = document.createElement("div");
            controls.className = "group-controls";

            const mode = document.createElement("span");
            mode.className = "group-mode";
            mode.textContent = group.multiple ? "Multi-select" : "Pilih 1";
            controls.appendChild(mode);

            const hasGroupSelection = group.modules.some((m) => state.selected.has(m.id));
            if (hasGroupSelection) {
              const clearBtn = document.createElement("button");
              clearBtn.type = "button";
              clearBtn.className = "group-clear";
              clearBtn.textContent = "Kosongkan";
              clearBtn.addEventListener("click", () => {
                for (const m of group.modules) {
                  state.selected.delete(m.id);
                }
                state.presetId = null;
                render();
              });
              controls.appendChild(clearBtn);
            }

            head.appendChild(title);
            head.appendChild(controls);
            groupEl.appendChild(head);

            const desc = document.createElement("p");
            desc.className = "group-desc";
            desc.textContent = group.description;
            groupEl.appendChild(desc);

            const grid = document.createElement("div");
            grid.className = "option-grid";

            for (const item of matchingModules) {
              const mod = item.mod;
              const blockReason = item.blockReason;
              const isSelected = state.selected.has(mod.id);
              const isAuto = !isSelected && autoSet.has(mod.id);
              const isDisabled = Boolean(blockReason) && !isSelected;

              const card = document.createElement("label");
              card.className = "option-card";
              if (isSelected) card.classList.add("is-selected");
              if (isAuto) card.classList.add("is-auto");
              if (isDisabled) card.classList.add("is-disabled");

              const input = document.createElement("input");
              input.type = group.multiple ? "checkbox" : "radio";
              if (!group.multiple) {
                input.name = "group-" + group.key;
              }
              input.value = mod.id;
              input.checked = isSelected;
              input.disabled = isDisabled;

              input.addEventListener("change", () => {
                if (!group.multiple) {
                  for (const peer of group.modules) {
                    state.selected.delete(peer.id);
                  }
                  if (input.checked) {
                    state.selected.add(mod.id);
                  }
                } else {
                  if (input.checked) {
                    state.selected.add(mod.id);
                  } else {
                    state.selected.delete(mod.id);
                  }
                }
                state.presetId = null;
                render();
              });

              const body = document.createElement("span");
              body.className = "option-body";

              let notesHtml = "";
              if (isDisabled && blockReason) {
                notesHtml +=
                  '<span class="option-note option-note-err">Tidak kompatibel: ' +
                  escapeHtml(blockReason) +
                  "</span>";
              } else if (isAuto) {
                notesHtml +=
                  '<span class="option-note option-note-auto">Otomatis aktif dari pilihan lain</span>';
              } else {
                if (mod.requires.length > 0) {
                  notesHtml +=
                    '<span class="option-note option-note-req">Syarat: ' +
                    escapeHtml(mod.requires.map(formatReqLabel).join(", ")) +
                    "</span>";
                }
                if (mod.auto_include.length > 0) {
                  notesHtml +=
                    ' <span class="option-note option-note-auto">Auto: ' +
                    escapeHtml(mod.auto_include.join(", ")) +
                    "</span>";
                }
              }

              body.innerHTML =
                '<span class="option-title">' +
                escapeHtml(mod.title) +
                '</span><span class="option-id">' +
                escapeHtml(mod.id) +
                '</span><span class="option-desc">' +
                escapeHtml(mod.description) +
                "</span>" +
                notesHtml;

              card.appendChild(input);
              card.appendChild(body);
              grid.appendChild(card);
            }

            groupEl.appendChild(grid);
            groupsFrag.appendChild(groupEl);
          }

          if (sectionMatchCount === 0) continue;

          const head = document.createElement("div");
          head.className = "spec-section-head";
          head.innerHTML =
            '<h2 class="spec-section-title"><span class="spec-index">' +
            escapeHtml(section.index) +
            "</span><span>" +
            escapeHtml(section.label) +
            "</span></h2>";
          sectionEl.appendChild(head);

          const coreNote = document.createElement("p");
          coreNote.className = "spec-core-note";
          coreNote.textContent =
            section.domain === "bridge"
              ? "Aturan berpasangan antar-domain. Modul bridges/conventions/_core otomatis ikut saat minimal satu bridge dipilih."
              : "Modul " + section.domain + "/_core otomatis ikut saat domain ini aktif. Output: " + section.guideFile + ".";
          sectionEl.appendChild(coreNote);

          sectionEl.appendChild(groupsFrag);
          container.appendChild(sectionEl);
        }

        if (visibleOptions === 0) {
          const empty = document.createElement("div");
          empty.className = "empty-state";
          empty.innerHTML =
            "<h2>Tidak ada modul yang cocok</h2>" +
            '<p>Pencarian "' +
            escapeHtml(state.search) +
            '"' +
            (state.compatibleOnly ? " dengan filter kompatibilitas aktif" : "") +
            " tidak menemukan modul pada domain yang aktif.</p>";
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn-primary";
          btn.textContent = "Reset Pencarian & Filter";
          btn.addEventListener("click", () => {
            state.search = "";
            state.compatibleOnly = false;
            document.getElementById("module-search").value = "";
            document.getElementById("toggle-compatible-only").checked = false;
            render();
          });
          empty.appendChild(btn);
          container.appendChild(empty);
        }

        document.getElementById("filter-count").textContent =
          "Menampilkan " + visibleOptions + " dari " + totalInActiveDomains + " opsi modul pada domain aktif.";
      }

      function renderSummary(resolution) {
        const presetLabelEl = document.getElementById("ledger-preset-label");
        presetLabelEl.textContent = state.presetId
          ? "Berbasis preset: " + state.presetId
          : "Konfigurasi custom (" + resolution.activeDomains.length + " domain aktif)";

        const statusBox = document.getElementById("status-box");
        if (resolution.activeDomains.length === 0) {
          statusBox.className = "status-box status-warn";
          statusBox.innerHTML =
            "<strong>Belum ada domain dipilih</strong>Aktifkan minimal satu domain agar panduan dapat dikompilasi.";
        } else if (resolution.errors.length > 0) {
          statusBox.className = "status-box status-err";
          statusBox.innerHTML =
            "<strong>Perlu penyesuaian (" +
            resolution.errors.length +
            " masalah)</strong><ul class=\\"status-list\\">" +
            resolution.errors.map((e) => "<li>" + escapeHtml(e) + "</li>").join("") +
            "</ul>";
        } else if (resolution.selected.length === 0) {
          statusBox.className = "status-box status-warn";
          statusBox.innerHTML =
            "<strong>Baru modul inti (_core) yang aktif</strong>Pilih preset di atas atau centang modul sesuai stack proyek Anda.";
        } else {
          statusBox.className = "status-box status-ok";
          statusBox.innerHTML =
            "<strong>Kombinasi valid dan siap dikompilasi</strong>Seluruh syarat dan aturan kompatibilitas terpenuhi.";
        }

        document.getElementById("count-selected").textContent = String(resolution.selected.length);
        document.getElementById("count-auto").textContent = String(
          resolution.coreIds.length + resolution.autoIncludedIds.length,
        );
        document.getElementById("count-total").textContent = String(resolution.resolvedIds.length);

        const outDir = normalizeOutDir(state.outDir);
        const fileList = document.getElementById("output-files");
        fileList.innerHTML = "";
        for (const domain of resolution.activeDomains) {
          const li = document.createElement("li");
          li.innerHTML =
            escapeHtml(outDir + "/" + CATALOG.domainGuideFiles[domain]) +
            '<span class="file-tag">auto-generated</span>';
          fileList.appendChild(li);
        }
        if (resolution.activeDomains.length > 0) {
          const agentsLi = document.createElement("li");
          agentsLi.innerHTML = 'AGENTS.md<span class="file-tag">dibuat sekali</span>';
          fileList.appendChild(agentsLi);

          const manifestLi = document.createElement("li");
          manifestLi.innerHTML = '.guides.json<span class="file-tag">manifest</span>';
          fileList.appendChild(manifestLi);
        }

        const cliText = buildCliCommand(resolution);
        document.getElementById("cli-preview").textContent = cliText;

        const detailsSummary = document.getElementById("details-summary");
        detailsSummary.textContent = "Lihat daftar modul aktif (" + resolution.resolvedIds.length + ")";
        const chipList = document.getElementById("selected-module-list");
        chipList.innerHTML = "";
        for (const id of resolution.resolvedIds) {
          const li = document.createElement("li");
          const tag = resolution.coreIds.includes(id)
            ? " [core]"
            : resolution.autoIncludedIds.includes(id)
              ? " [auto]"
              : "";
          li.textContent = id + tag;
          chipList.appendChild(li);
        }

        const mobileBarText = document.getElementById("mobile-bar-text");
        mobileBarText.textContent =
          resolution.errors.length > 0
            ? resolution.errors.length + " konflik perlu dicek"
            : resolution.selected.length + " modul dipilih (" + resolution.activeDomains.length + " file)";

        const disableExport = resolution.activeDomains.length === 0;
        document.getElementById("btn-download-md").disabled = disableExport;
        document.getElementById("btn-download-yaml").disabled = disableExport;
        document.getElementById("btn-copy-cli").disabled = disableExport;
      }

      function render() {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        renderPresets();
        renderDomainBar(resolution);
        renderSections(resolution);
        renderSummary(resolution);
      }

      // Wire inputs & export actions
      document.getElementById("input-outdir").addEventListener("input", (e) => {
        state.outDir = e.target.value;
        renderSummary(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("input-prdpath").addEventListener("input", (e) => {
        state.prdPath = e.target.value;
        renderSummary(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("module-search").addEventListener("input", (e) => {
        state.search = e.target.value;
        renderSections(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("toggle-compatible-only").addEventListener("change", (e) => {
        state.compatibleOnly = e.target.checked;
        renderSections(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("team-notes").addEventListener("input", (e) => {
        state.notes = e.target.value;
      });

      document.getElementById("btn-reset").addEventListener("click", () => {
        state.presetId = null;
        state.activeDomains = new Set(CATALOG.domains);
        state.selected = new Set();
        state.notes = "";
        document.getElementById("team-notes").value = "";
        setFeedback("Pilihan modul dikosongkan.");
        render();
      });

      document.getElementById("btn-download-md").addEventListener("click", () => {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        triggerDownload("PLAYBOOK_FORM.md", buildMarkdownExport(resolution), "text/markdown;charset=utf-8");
        setFeedback("PLAYBOOK_FORM.md berhasil diunduh. Simpan di proyek lalu jalankan init --config PLAYBOOK_FORM.md.");
      });

      document.getElementById("btn-download-yaml").addEventListener("click", () => {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        triggerDownload("playbook.form.yaml", buildYamlExport(resolution), "application/yaml;charset=utf-8");
        setFeedback("playbook.form.yaml berhasil diunduh. Jalankan init --config playbook.form.yaml.");
      });

      document.getElementById("btn-copy-cli").addEventListener("click", async () => {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        const cmd = buildCliCommand(resolution);
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(cmd);
          } else {
            const ta = document.createElement("textarea");
            ta.value = cmd;
            ta.setAttribute("readonly", "");
            ta.style.position = "absolute";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
          }
          setFeedback("Perintah CLI berhasil disalin ke clipboard.");
        } catch (_err) {
          setFeedback("Salin manual dari kotak Perintah CLI di atas.");
        }
      });

      render();
    })();
  </script>
</body>
</html>
`;
}

// cli/src/ui/format.ts
import pc from "picocolors";
var defaultIO = {
  stdout: (text2) => process.stdout.write(`${text2}
`),
  stderr: (text2) => process.stderr.write(`${text2}
`)
};
function heading(title) {
  return pc.bold(pc.cyan(title));
}
function subheading(title) {
  return pc.bold(title);
}
function success(text2) {
  return `${pc.green("\u2713")} ${text2}`;
}
function info(text2) {
  return `${pc.blue("i")} ${text2}`;
}
function warn(text2) {
  return `${pc.yellow("!")} ${text2}`;
}
function error(text2) {
  return `${pc.red("\u2717")} ${text2}`;
}
function dim(text2) {
  return pc.dim(text2);
}
function formatResolutionErrors(errors) {
  return errors.map((e) => `  ${pc.red("\u2022")} [${e.code}] ${e.message}`).join("\n");
}
function formatValidationIssues(issues) {
  return issues.map((issue) => {
    const badge = issue.severity === "error" ? pc.red("ERROR") : pc.yellow("WARN");
    return `  ${badge} [${issue.code}] ${issue.filePath}
    ${issue.message}`;
  }).join("\n");
}

// cli/src/commands/form.ts
var DEFAULT_FILENAMES = {
  md: "PLAYBOOK_FORM.md",
  yaml: "playbook.form.yaml",
  web: "playbook-form.html"
};
function parseFormat(raw) {
  const normalized = (raw ?? "md").trim().toLowerCase();
  if (normalized === "md" || normalized === "markdown") return "md";
  if (normalized === "yaml" || normalized === "yml") return "yaml";
  if (normalized === "web" || normalized === "html") return "web";
  return null;
}
function runForm(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const format = parseFormat(options.format);
  if (!format) {
    io.stderr(
      error(`Format form tidak dikenal "${options.format}". Gunakan salah satu: md, yaml, web.`)
    );
    return 1;
  }
  const catalogDir = options.catalogDir ?? process.env.DEV_PLAYBOOK_CATALOG ?? process.env.AGENT_GUIDES_CATALOG ?? resolvePackageRoot();
  const catalog = loadCatalog(catalogDir);
  const targetRel = options.out?.trim() || DEFAULT_FILENAMES[format];
  const targetPath = resolve4(projectRoot, targetRel);
  if (existsSync4(targetPath) && !options.force) {
    io.stderr(
      error(
        `File ${targetRel} sudah ada. Gunakan --force untuk menimpa atau tentukan path lain lewat --out.`
      )
    );
    return 1;
  }
  let content;
  try {
    if (format === "md") {
      content = generateMarkdownForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        prdPath: options.prd
      });
    } else if (format === "yaml") {
      content = generateYamlForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        prdPath: options.prd
      });
    } else {
      content = generateWebFormHtml(catalog);
    }
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }
  mkdirSync2(dirname2(targetPath), { recursive: true });
  writeFileSync2(targetPath, content, "utf8");
  const lines = [
    heading("dev-playbook form created"),
    success(`Written ${targetPath} (${format.toUpperCase()}, catalog v${catalog.version})`)
  ];
  if (format === "web") {
    lines.push(info(`Buka ${targetRel} di browser untuk memilih kombinasi aturan secara visual.`));
  } else {
    lines.push(
      info(`Diskusikan & isi opsi di ${targetRel}, lalu pratinjau dengan:`),
      `  pnpm dlx github:Ardiyanto24/dev-playbook init --config ${targetRel} --dry-run`
    );
  }
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/init.ts
import { existsSync as existsSync5, readFileSync as readFileSync5 } from "fs";
import { resolve as resolve5 } from "path";

// cli/src/core/compiler.ts
var DOMAIN_TITLES = {
  frontend: "Panduan Frontend (FRONTEND_GUIDE)",
  backend: "Panduan Backend (BACKEND_GUIDE)",
  database: "Panduan Database (DATABASE_GUIDE)",
  git: "Panduan Git & CI/CD (GIT_GUIDE)",
  ops: "Panduan Infrastruktur & Operasional (OPS_GUIDE)"
};
var FENCE_RE2 = /^(`{3,}|~{3,})/;
var H2_RE = /^##\s+(?:\d+[.)]\s+)?(.+)$/;
function compareText2(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function updateFenceState2(line, activeFence) {
  const trimmed = line.trimStart();
  const match = FENCE_RE2.exec(trimmed);
  if (!match) {
    return activeFence;
  }
  const marker = match[1];
  if (activeFence === null) {
    return marker;
  }
  if (trimmed.startsWith(activeFence[0].repeat(activeFence.length)) && trimmed.trim() === marker) {
    return null;
  }
  return activeFence;
}
function numberLevel2Headings(body, startNumber) {
  let current = startNumber;
  let activeFence = null;
  const lines = body.split("\n").map((line) => {
    activeFence = updateFenceState2(line, activeFence);
    if (activeFence !== null) {
      return line;
    }
    const match = H2_RE.exec(line);
    if (!match) {
      return line;
    }
    const heading2 = `## ${current}. ${match[1].trim()}`;
    current += 1;
    return heading2;
  });
  return { text: lines.join("\n").trim(), nextNumber: current };
}
function compileGuides(input) {
  const { resolved, catalogVersion, presetId } = input;
  if (!resolved.ok) {
    const summary = resolved.errors.map((e) => e.message).join("; ");
    throw new Error(`Cannot compile guides with resolution errors: ${summary}`);
  }
  const activeSet = new Set(resolved.activeDomains);
  const orderedActiveDomains = DOMAINS.filter((d) => activeSet.has(d));
  const presetLabel = presetId ?? "custom";
  return orderedActiveDomains.map((domain) => {
    const entries = [];
    for (const mod of resolved.resolved) {
      for (const fragment of mod.fragments) {
        if (fragment.target === domain) {
          entries.push({ module: mod, fragment });
        }
      }
    }
    entries.sort((a, b) => {
      const orderCmp = a.module.frontmatter.order - b.module.frontmatter.order;
      if (orderCmp !== 0) return orderCmp;
      return compareText2(a.module.frontmatter.id, b.module.frontmatter.id);
    });
    const moduleIds = entries.map((e) => e.module.frontmatter.id);
    const filename = getGuideFilename(domain);
    const headerLines = [
      `<!-- AUTO-GENERATED by dev-playbook v${catalogVersion} | DO NOT EDIT MANUALLY -->`,
      `<!-- Preset: ${presetLabel} | Modules: ${moduleIds.join(", ")} -->`,
      "",
      `# ${DOMAIN_TITLES[domain]}`,
      "",
      `> Dihasilkan otomatis oleh \`dev-playbook\` v${catalogVersion} (preset: \`${presetLabel}\`). Jangan edit manual; jalankan \`update\` atau \`reconfigure\`, dan catat pengecualian proyek di \`AGENTS.md\`.`,
      `> Modul aktif: ${moduleIds.map((id) => `\`${id}\``).join(", ")}`
    ];
    const relatedDomains = orderedActiveDomains.filter((other) => other !== domain);
    if (relatedDomains.length > 0) {
      const links = relatedDomains.map((other) => {
        const otherFile = getGuideFilename(other);
        return `[${otherFile}](./${otherFile})`;
      }).join(" | ");
      headerLines.push(`> Panduan terkait: ${links}`);
    }
    const sections = [];
    const checklistItems = [];
    const seenChecklist = /* @__PURE__ */ new Set();
    let sectionNumber = 1;
    for (const entry of entries) {
      const numbered = numberLevel2Headings(entry.fragment.body, sectionNumber);
      sectionNumber = numbered.nextNumber;
      sections.push(numbered.text);
      for (const item of entry.fragment.checklist) {
        if (!seenChecklist.has(item)) {
          seenChecklist.add(item);
          checklistItems.push(item);
        }
      }
    }
    if (checklistItems.length > 0) {
      const checklistBlock = [
        `## ${sectionNumber}. Checklist Validasi Sebelum Selesai (untuk AI)`,
        "",
        ...checklistItems.map((item) => `- [ ] ${item}`)
      ].join("\n");
      sections.push(checklistBlock);
    }
    const content = [headerLines.join("\n"), "---", ...sections].join("\n\n") + "\n";
    return {
      domain,
      filename,
      moduleIds,
      content
    };
  });
}

// cli/src/core/resolver.ts
var BRIDGE_CORE_ID = "bridges/conventions/_core";
var MAX_AUTO_INCLUDE_PASSES = 5;
function compareText3(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function isDomainActive(mod, activeSet) {
  return mod.frontmatter.domain === "bridge" || activeSet.has(mod.frontmatter.domain);
}
function detectAutoIncludeCycle(catalog, startIds, activeSet) {
  const state = /* @__PURE__ */ new Map();
  const stack = [];
  function dfs(id) {
    state.set(id, 1);
    stack.push(id);
    const mod = catalog.getModule(id);
    if (mod) {
      for (const nextId of mod.frontmatter.auto_include) {
        const nextMod = catalog.getModule(nextId);
        if (!nextMod || !isDomainActive(nextMod, activeSet)) {
          continue;
        }
        const nextState = state.get(nextId) ?? 0;
        if (nextState === 1) {
          const cycleStart = stack.indexOf(nextId);
          return [...stack.slice(cycleStart), nextId];
        }
        if (nextState === 0) {
          const found = dfs(nextId);
          if (found) return found;
        }
      }
    }
    stack.pop();
    state.set(id, 2);
    return null;
  }
  for (const id of startIds) {
    if ((state.get(id) ?? 0) === 0) {
      const cycle = dfs(id);
      if (cycle) return cycle;
    }
  }
  return null;
}
function collectSatisfiedTokens(modules) {
  const tokens = /* @__PURE__ */ new Set();
  for (const mod of modules) {
    tokens.add(mod.frontmatter.id);
    for (const cap of mod.frontmatter.provides) {
      tokens.add(cap);
    }
  }
  return tokens;
}
function findConflictsBetween(a, b) {
  if (a.frontmatter.id === b.frontmatter.id) {
    return null;
  }
  const bTokens = /* @__PURE__ */ new Set([b.frontmatter.id, ...b.frontmatter.provides]);
  for (const ref of a.frontmatter.conflicts) {
    if (bTokens.has(ref)) {
      return `"${a.frontmatter.id}" conflicts with "${b.frontmatter.id}" (rule: ${ref})`;
    }
  }
  const aTokens = /* @__PURE__ */ new Set([a.frontmatter.id, ...a.frontmatter.provides]);
  for (const ref of b.frontmatter.conflicts) {
    if (aTokens.has(ref)) {
      return `"${b.frontmatter.id}" conflicts with "${a.frontmatter.id}" (rule: ${ref})`;
    }
  }
  return null;
}
function resolveSelection(catalog, input) {
  const activeDomains = Array.from(new Set(input.activeDomains));
  const activeSet = new Set(activeDomains);
  const selected = Array.from(new Set(input.selectedModuleIds));
  const errors = [];
  const resolvedMap = /* @__PURE__ */ new Map();
  const autoIncludedSet = /* @__PURE__ */ new Set();
  for (const id of selected) {
    const mod = catalog.getModule(id);
    if (!mod) {
      errors.push({
        code: "unknown_module",
        moduleId: id,
        message: `Unknown module ID: "${id}"`
      });
      continue;
    }
    if (!isDomainActive(mod, activeSet)) {
      errors.push({
        code: "inactive_domain",
        moduleId: id,
        target: mod.frontmatter.domain,
        message: `Module "${id}" belongs to inactive domain "${mod.frontmatter.domain}"`
      });
      continue;
    }
    resolvedMap.set(id, mod);
  }
  for (const domain of activeDomains) {
    const coreId = `${domain}/_core`;
    const coreMod = catalog.getModule(coreId);
    if (!coreMod) {
      errors.push({
        code: "missing_core",
        moduleId: coreId,
        target: domain,
        message: `Missing required core module "${coreId}" for active domain "${domain}"`
      });
      continue;
    }
    if (!resolvedMap.has(coreId)) {
      resolvedMap.set(coreId, coreMod);
      autoIncludedSet.add(coreId);
    }
  }
  const cycle = detectAutoIncludeCycle(catalog, Array.from(resolvedMap.keys()), activeSet);
  if (cycle) {
    errors.push({
      code: "auto_include_cycle",
      moduleId: cycle[0],
      message: `Circular auto_include detected: ${cycle.join(" -> ")}`
    });
  } else {
    for (let pass = 0; pass < MAX_AUTO_INCLUDE_PASSES; pass++) {
      let addedInPass = false;
      const snapshot = Array.from(resolvedMap.values());
      for (const mod of snapshot) {
        for (const incId of mod.frontmatter.auto_include) {
          const incMod = catalog.getModule(incId);
          if (!incMod) {
            errors.push({
              code: "unknown_module",
              moduleId: mod.frontmatter.id,
              target: incId,
              message: `Module "${mod.frontmatter.id}" auto_includes unknown module "${incId}"`
            });
            continue;
          }
          if (!isDomainActive(incMod, activeSet)) {
            continue;
          }
          if (!resolvedMap.has(incId)) {
            resolvedMap.set(incId, incMod);
            autoIncludedSet.add(incId);
            addedInPass = true;
          }
        }
      }
      if (!addedInPass) {
        break;
      }
    }
  }
  const hasActiveBridge = Array.from(resolvedMap.values()).some(
    (mod) => mod.frontmatter.domain === "bridge"
  );
  if (hasActiveBridge && !resolvedMap.has(BRIDGE_CORE_ID)) {
    const bridgeCore = catalog.getModule(BRIDGE_CORE_ID);
    if (!bridgeCore) {
      errors.push({
        code: "missing_core",
        moduleId: BRIDGE_CORE_ID,
        target: "bridge",
        message: `Missing required bridge core module "${BRIDGE_CORE_ID}"`
      });
    } else {
      resolvedMap.set(BRIDGE_CORE_ID, bridgeCore);
      autoIncludedSet.add(BRIDGE_CORE_ID);
    }
  }
  const resolved = Array.from(resolvedMap.values()).sort((a, b) => {
    const domainCmp = compareText3(a.frontmatter.domain, b.frontmatter.domain);
    if (domainCmp !== 0) return domainCmp;
    const orderCmp = a.frontmatter.order - b.frontmatter.order;
    if (orderCmp !== 0) return orderCmp;
    return compareText3(a.frontmatter.id, b.frontmatter.id);
  });
  const satisfied = collectSatisfiedTokens(resolved);
  for (const mod of resolved) {
    for (const req of mod.frontmatter.requires) {
      if (!satisfied.has(req)) {
        errors.push({
          code: "missing_requirement",
          moduleId: mod.frontmatter.id,
          target: req,
          message: `Module "${mod.frontmatter.id}" requires "${req}" which is not satisfied`
        });
      }
    }
  }
  const reportedPairs = /* @__PURE__ */ new Set();
  for (let i = 0; i < resolved.length; i++) {
    const a = resolved[i];
    for (let j = i + 1; j < resolved.length; j++) {
      const b = resolved[j];
      const conflictMsg = findConflictsBetween(a, b);
      if (conflictMsg) {
        const pairKey = [a.frontmatter.id, b.frontmatter.id].sort(compareText3).join("|");
        if (!reportedPairs.has(pairKey)) {
          reportedPairs.add(pairKey);
          errors.push({
            code: "conflict",
            moduleId: a.frontmatter.id,
            target: b.frontmatter.id,
            message: conflictMsg
          });
        }
      }
    }
  }
  return {
    ok: errors.length === 0,
    activeDomains,
    selected,
    autoIncluded: Array.from(autoIncludedSet).sort(compareText3),
    resolved,
    resolvedIds: resolved.map((m) => m.frontmatter.id),
    errors
  };
}
function filterCompatibleOptions(catalog, currentSelection, candidates, activeDomains) {
  const activeSet = new Set(activeDomains);
  const base = resolveSelection(catalog, {
    activeDomains,
    selectedModuleIds: currentSelection
  });
  const compatible = [];
  const incompatible = [];
  for (const candidate of candidates) {
    const reasons = [];
    if (!isDomainActive(candidate, activeSet)) {
      reasons.push(`Domain "${candidate.frontmatter.domain}" is not active`);
    }
    const candidateBundle = [candidate];
    for (const incId of candidate.frontmatter.auto_include) {
      const incMod = catalog.getModule(incId);
      if (incMod && isDomainActive(incMod, activeSet)) {
        candidateBundle.push(incMod);
      }
    }
    for (const existing of base.resolved) {
      for (const candMod of candidateBundle) {
        const conflict = findConflictsBetween(candMod, existing);
        if (conflict) {
          reasons.push(conflict);
        }
      }
    }
    const availableTokens = collectSatisfiedTokens([...base.resolved, ...candidateBundle]);
    for (const req of candidate.frontmatter.requires) {
      if (!availableTokens.has(req)) {
        reasons.push(`Requires "${req}"`);
      }
    }
    if (reasons.length === 0) {
      compatible.push(candidate);
    } else {
      incompatible.push({ module: candidate, reasons });
    }
  }
  return { compatible, incompatible };
}

// cli/src/ui/wizard.ts
import * as clack from "@clack/prompts";
var WIZARD_DOMAIN_ORDER = DOMAIN_SECTION_ORDER;
var clackPromptAdapter = {
  intro: (title) => clack.intro(title),
  outro: (message) => clack.outro(message),
  note: (message, title) => clack.note(message, title),
  cancel: (message) => clack.cancel(message),
  isCancel: (value) => clack.isCancel(value),
  select: (opts) => clack.select({
    message: opts.message,
    options: opts.options,
    initialValue: opts.initialValue
  }),
  multiselect: (opts) => clack.multiselect({
    message: opts.message,
    options: opts.options,
    initialValues: opts.initialValues,
    required: opts.required
  }),
  text: (opts) => clack.text(opts)
};
function shouldAskBridges(activeDomains) {
  const activeSet = new Set(activeDomains);
  const coreAppDomains = ["frontend", "backend", "database"];
  const count = coreAppDomains.filter((d) => activeSet.has(d)).length;
  return count >= 2;
}
async function runWizard(catalog, options = {}) {
  const prompts = options.prompts ?? clackPromptAdapter;
  const mode = options.mode ?? "init";
  const initial = options.initialSelection;
  const defaultOutDir = initial?.outDir ?? options.defaultOutDir ?? "docs/guide";
  prompts.intro(
    mode === "reconfigure" ? "dev-playbook reconfigure" : `dev-playbook init (v${catalog.version})`
  );
  if (mode === "init" && catalog.presets.length > 0) {
    const modeOptions = [
      ...catalog.presets.map((p) => ({
        value: `preset:${p.config.id}`,
        label: `Preset: ${p.config.title}`,
        hint: `${p.config.id} (${p.config.domains.join(", ")})`
      })),
      {
        value: "custom",
        label: "Custom (pilih domain dan modul secara manual)",
        hint: "wizard interaktif"
      }
    ];
    const pickedMode = await prompts.select({
      message: "Pilih preset siap pakai atau konfigurasi custom:",
      options: modeOptions,
      initialValue: initial?.preset ? `preset:${initial.preset}` : void 0
    });
    if (prompts.isCancel(pickedMode)) {
      prompts.cancel("Dibatalkan oleh pengguna.");
      return null;
    }
    if (pickedMode.startsWith("preset:")) {
      const presetId = pickedMode.slice("preset:".length);
      const preset = catalog.getPreset(presetId);
      if (!preset) {
        prompts.cancel(`Preset "${presetId}" tidak ditemukan.`);
        return null;
      }
      const outDirInput = await prompts.text({
        message: "Folder output panduan:",
        placeholder: defaultOutDir,
        defaultValue: defaultOutDir,
        initialValue: defaultOutDir
      });
      if (prompts.isCancel(outDirInput)) {
        prompts.cancel("Dibatalkan oleh pengguna.");
        return null;
      }
      return {
        domains: [...preset.config.domains],
        preset: preset.config.id,
        selected: [...preset.config.modules],
        outDir: outDirInput.trim() || defaultOutDir
      };
    }
  }
  const initialDomains = initial?.domains && initial.domains.length > 0 ? [...initial.domains] : [...DOMAINS];
  const pickedDomains = await prompts.multiselect({
    message: "Pilih domain panduan yang aktif untuk proyek ini:",
    options: DOMAINS.map((domain) => ({
      value: domain,
      label: DOMAIN_META[domain].label,
      hint: DOMAIN_META[domain].hint
    })),
    initialValues: initialDomains,
    required: true
  });
  if (prompts.isCancel(pickedDomains)) {
    prompts.cancel("Dibatalkan oleh pengguna.");
    return null;
  }
  const activeSet = new Set(pickedDomains);
  const activeDomains = DOMAINS.filter((d) => activeSet.has(d));
  const initialSelectedSet = new Set(initial?.selected ?? []);
  const selected = [];
  for (const domain of WIZARD_DOMAIN_ORDER) {
    if (domain === "bridge") {
      if (!shouldAskBridges(activeDomains)) {
        continue;
      }
    } else if (!activeSet.has(domain)) {
      continue;
    }
    const domainModules = catalog.getModulesByDomain(domain);
    if (domainModules.length === 0) {
      continue;
    }
    const groups = sortGroupNames(
      domain,
      catalog.getGroupsForDomain(domain).filter((g) => g !== "_core")
    );
    for (const group of groups) {
      const groupModules = domainModules.filter((m) => m.frontmatter.group === group);
      const { compatible } = filterCompatibleOptions(
        catalog,
        selected,
        groupModules,
        activeDomains
      );
      if (compatible.length === 0) {
        continue;
      }
      const isMulti = isMultiSelectGroup(domain, group);
      const promptOptions = compatible.map((mod) => ({
        value: mod.frontmatter.id,
        label: mod.frontmatter.title,
        hint: mod.frontmatter.description
      }));
      if (isMulti) {
        const preselected = compatible.map((m) => m.frontmatter.id).filter((id) => initialSelectedSet.has(id));
        const picked = await prompts.multiselect({
          message: `[${domain}] Pilih opsi ${group} (opsional, multi-select):`,
          options: promptOptions,
          initialValues: preselected,
          required: false
        });
        if (prompts.isCancel(picked)) {
          prompts.cancel("Dibatalkan oleh pengguna.");
          return null;
        }
        selected.push(...picked);
      } else {
        const preselected = compatible.find(
          (m) => initialSelectedSet.has(m.frontmatter.id)
        )?.frontmatter.id;
        const picked = await prompts.select({
          message: `[${domain}] Pilih ${group}:`,
          options: promptOptions,
          initialValue: preselected
        });
        if (prompts.isCancel(picked)) {
          prompts.cancel("Dibatalkan oleh pengguna.");
          return null;
        }
        selected.push(picked);
      }
    }
  }
  let outDir = defaultOutDir;
  if (mode === "init") {
    const outDirInput = await prompts.text({
      message: "Folder output panduan:",
      placeholder: defaultOutDir,
      defaultValue: defaultOutDir,
      initialValue: defaultOutDir
    });
    if (prompts.isCancel(outDirInput)) {
      prompts.cancel("Dibatalkan oleh pengguna.");
      return null;
    }
    outDir = outDirInput.trim() || defaultOutDir;
  }
  return {
    domains: activeDomains,
    preset: null,
    selected: Array.from(new Set(selected)),
    outDir
  };
}

// cli/src/commands/init.ts
function parseCsv(value) {
  if (!value) {
    return [];
  }
  return value.split(",").map((item) => item.trim()).filter((item) => item.length > 0);
}
function parseDomainsCsv(value) {
  const rawItems = parseCsv(value);
  if (rawItems.length === 0) {
    return { error: "At least one domain must be provided." };
  }
  const domains = [];
  for (const item of rawItems) {
    const parsed = DomainSchema.safeParse(item);
    if (!parsed.success) {
      return {
        error: `Invalid domain "${item}". Valid domains: ${DOMAINS.join(", ")}`
      };
    }
    if (!domains.includes(parsed.data)) {
      domains.push(parsed.data);
    }
  }
  return { domains };
}
async function runInit(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DEV_PLAYBOOK_CATALOG ?? process.env.AGENT_GUIDES_CATALOG ?? resolvePackageRoot();
  const catalog = loadCatalog(catalogDir);
  const nonInteractive = Boolean(
    options.config || options.yes || options.preset || options.domains || options.modules
  );
  let activeDomains;
  let selectedModules;
  let presetId = null;
  let outDir = normalizeOutDir(options.out ?? "docs/guide");
  let prdPath = options.prd ?? "docs/PRD.md";
  if (options.config) {
    const configPath = resolve5(projectRoot, options.config);
    if (!existsSync5(configPath)) {
      io.stderr(error(`File konfigurasi form tidak ditemukan: ${configPath}`));
      return 1;
    }
    let parsedForm;
    try {
      const rawContent = readFileSync5(configPath, "utf8");
      parsedForm = parseFormConfig(configPath, rawContent);
    } catch (err) {
      io.stderr(error(err instanceof Error ? err.message : String(err)));
      return 1;
    }
    if (!options.out && parsedForm.outDir) {
      outDir = normalizeOutDir(parsedForm.outDir);
    }
    if (!options.prd && parsedForm.prdPath) {
      prdPath = parsedForm.prdPath;
    }
    if (parsedForm.preset && parsedForm.modules.length === 0) {
      const preset = catalog.getPreset(parsedForm.preset);
      if (!preset) {
        const available = catalog.presets.map((p) => p.config.id).join(", ") || "(none)";
        io.stderr(
          error(`Unknown preset "${parsedForm.preset}" in ${options.config}. Available presets: ${available}`)
        );
        return 1;
      }
      presetId = preset.config.id;
      activeDomains = parsedForm.domains.length > 0 ? [...parsedForm.domains] : [...preset.config.domains];
      selectedModules = [...preset.config.modules];
    } else {
      activeDomains = [...parsedForm.domains];
      selectedModules = [...parsedForm.modules];
      if (parsedForm.preset) {
        const preset = catalog.getPreset(parsedForm.preset);
        if (preset) {
          if (activeDomains.length === 0) {
            activeDomains = [...preset.config.domains];
          }
          const sameDomains = preset.config.domains.length === activeDomains.length && preset.config.domains.every((d) => activeDomains.includes(d));
          const sameMods = preset.config.modules.length === selectedModules.length && preset.config.modules.every((m) => selectedModules.includes(m));
          presetId = sameDomains && sameMods ? preset.config.id : null;
        }
      }
    }
    if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      activeDomains = parsed.domains;
    }
    if (options.modules) {
      selectedModules = Array.from(/* @__PURE__ */ new Set([...selectedModules, ...parseCsv(options.modules)]));
      presetId = null;
    }
  } else if (nonInteractive) {
    if (options.preset) {
      const preset = catalog.getPreset(options.preset);
      if (!preset) {
        const available = catalog.presets.map((p) => p.config.id).join(", ") || "(none)";
        io.stderr(error(`Unknown preset "${options.preset}". Available presets: ${available}`));
        return 1;
      }
      presetId = preset.config.id;
      activeDomains = [...preset.config.domains];
      selectedModules = [...preset.config.modules];
      if (options.domains) {
        const parsed = parseDomainsCsv(options.domains);
        if (parsed.error || !parsed.domains) {
          io.stderr(error(parsed.error ?? "Invalid domains"));
          return 1;
        }
        activeDomains = parsed.domains;
      }
      if (options.modules) {
        selectedModules = Array.from(/* @__PURE__ */ new Set([...selectedModules, ...parseCsv(options.modules)]));
      }
    } else if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      activeDomains = parsed.domains;
      selectedModules = parseCsv(options.modules);
    } else {
      io.stderr(
        error(
          "Non-interactive init requires --config <file>, --preset <id>, or --domains <csv> (with optional --modules <csv>)."
        )
      );
      return 1;
    }
  } else {
    const wizardResult = await runWizard(catalog, {
      mode: "init",
      defaultOutDir: outDir,
      prompts: options.prompts
    });
    if (!wizardResult) {
      return 1;
    }
    activeDomains = wizardResult.domains;
    selectedModules = wizardResult.selected;
    presetId = wizardResult.preset;
    outDir = normalizeOutDir(wizardResult.outDir);
  }
  const resolved = resolveSelection(catalog, {
    activeDomains,
    selectedModuleIds: selectedModules
  });
  if (!resolved.ok) {
    io.stderr(
      [error("Failed to resolve module selection:"), formatResolutionErrors(resolved.errors)].join(
        "\n"
      )
    );
    return 1;
  }
  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId
  });
  if (options.dryRun) {
    const coreIds = resolved.resolvedIds.filter((id) => id.endsWith("/_core"));
    const coreSet = new Set(coreIds);
    const autoOnlyIds = resolved.autoIncluded.filter((id) => !coreSet.has(id));
    const autoSet = new Set(autoOnlyIds);
    const previewLines = [
      heading("dev-playbook init --dry-run (pratinjau)"),
      success(
        `Kombinasi valid: ${resolved.activeDomains.length} domain aktif, ${resolved.resolvedIds.length} modul total (${resolved.selected.length} dipilih, ${coreIds.length} core, ${autoOnlyIds.length} auto-include)`
      ),
      info(`Output folder: ${outDir}/ | PRD path: ${prdPath} | Preset: ${presetId ?? "custom"}`),
      "",
      "File yang akan dibuat:",
      ...compiled.map((g) => `  - ${outDir}/${g.filename}`),
      "  - .guides.json",
      "  - AGENTS.md (hanya jika belum ada)",
      "",
      "Modul aktif:",
      ...resolved.resolvedIds.map((id) => {
        const tag = coreSet.has(id) ? " [core]" : autoSet.has(id) ? " [auto]" : "";
        return `  - ${id}${tag}`;
      }),
      "",
      info("Dry run selesai: tidak ada file yang ditulis.")
    ];
    io.stdout(previewLines.join("\n"));
    return 0;
  }
  const writeResult = writeGeneratedGuides(projectRoot, outDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    schemaVersion: 1,
    catalogVersion: catalog.version,
    outDir,
    domains: resolved.activeDomains,
    preset: presetId,
    selected: resolved.selected,
    resolved: resolved.resolvedIds
  });
  const agentsResult = writeAgentsMd(projectRoot, {
    outDir,
    prdPath,
    domains: resolved.activeDomains,
    catalogVersion: catalog.version,
    force: Boolean(options.forceAgents)
  });
  const lines = [
    heading("dev-playbook init complete"),
    success(
      `Generated ${compiled.length} guide(s) in ${outDir}/ (${writeResult.written.length} written, ${writeResult.unchanged.length} unchanged)`
    ),
    success(`Manifest written: ${manifestPath}`)
  ];
  if (agentsResult.status === "created") {
    lines.push(success(`Created ${agentsResult.path}`));
  } else if (agentsResult.status === "overwritten") {
    lines.push(warn(`Overwrote ${agentsResult.path} (--force-agents)`));
  } else {
    lines.push(info(`Preserved existing ${agentsResult.path} (use --force-agents to overwrite)`));
  }
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/kickoff.ts
import { existsSync as existsSync6, mkdirSync as mkdirSync3, writeFileSync as writeFileSync3 } from "fs";
import { dirname as dirname3, join as join4, resolve as resolve6 } from "path";

// cli/src/core/spec-checklist.ts
function formatOptionLine(mod) {
  const tags = [];
  if (mod.frontmatter.requires.length > 0) {
    tags.push(`Syarat: ${mod.frontmatter.requires.map(formatRequirementLabel).join(", ")}`);
  }
  if (mod.frontmatter.auto_include.length > 0) {
    tags.push(`Otomatis tambah: ${mod.frontmatter.auto_include.map((id) => `\`${id}\``).join(", ")}`);
  }
  const suffix = tags.length > 0 ? ` *(${tags.join(" | ")})*` : "";
  return `  - \`${mod.frontmatter.id}\` (**${mod.frontmatter.title}**): ${mod.frontmatter.description}${suffix}`;
}
function renderCatalogGroupsForDomain(catalog, domain) {
  const groups = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
  const lines = [];
  for (const group of groups) {
    const meta = getGroupMeta(domain, group);
    const mods = catalog.getModulesByDomain(domain).filter((m) => m.frontmatter.group === group);
    if (mods.length === 0) continue;
    const modeLabel = meta.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
    lines.push(`- [ ] **${meta.title}** *(${modeLabel})*: ${meta.description}`);
    for (const mod of mods) {
      lines.push(formatOptionLine(mod));
    }
  }
  return lines;
}
function generateSpecChecklist(catalog) {
  const nonCoreCount = catalog.modules.filter((m) => m.frontmatter.group !== "_core").length;
  const lines = [
    `<!-- dev-playbook-spec-checklist | catalog v${catalog.version} -->`,
    `<!-- Dihasilkan otomatis dari katalog dev-playbook (${catalog.modules.length} modul, ${nonCoreCount} opsi pilihan, ${catalog.presets.length} preset). -->`,
    "",
    "# Checklist Diskusi Spesifikasi Proyek (`dev-playbook`)",
    "",
    "Dokumen ini adalah **panduan wawancara dan ceklist diskusi awal (Tahap 1)** untuk AI coding agent dan pemilik proyek sebelum menulis kode atau menarik aturan teknis final dari `dev-playbook`.",
    "",
    "---",
    "",
    "## Instruksi untuk AI Coding Agent",
    "",
    "Ikuti protokol berikut saat memandu user menyusun dokumen spesifikasi proyek:",
    "",
    "1. **Diskusi bertahap, bukan membanjiri pertanyaan:** bahas satu domain atau satu kelompok keputusan per giliran. Tawarkan opsi konkret dari daftar di bawah beserta trade-off singkatnya.",
    "2. **Tandai status setiap keputusan** di dokumen spec yang Anda tulis:",
    "   - **`[Putusan]`**: sudah disepakati dan dikunci.",
    "   - **`[Usulan]`**: arah default sementara yang masih bisa diubah.",
    "   - **`[Terbuka]`**: butuh data tambahan atau keputusan lanjutan sebelum eksekusi.",
    "3. **Hormati kompatibilitas antar-opsi:** perhatikan keterangan *(Syarat: ...)* pada setiap opsi agar keputusan di Backend, Frontend, Database, Bridges, dan Ops tidak saling bertabrakan.",
    "4. **Output Tahap 1:** susun dokumen spec proyek sesuai skalanya (mis. satu file `docs/PRD.md` / `docs/SPEC.md` untuk proyek kecil, atau terpisah `docs/shared-contract.md`, `docs/backend-spec.md`, `docs/frontend-spec.md`, `docs/database-spec.md`, `docs/ops-spec.md` untuk proyek menengah/besar).",
    "5. **Jembatan ke Tahap 2 (Tarik Aturan `dev-playbook`):** setelah seluruh poin kritis berstatus `[Putusan]`, petakan seluruh ID modul terpilih ke `PLAYBOOK_FORM.md`, jalankan pratinjau validasi, lalu kompilasi panduan teknis proyek (lihat Bagian 7 di bawah).",
    "",
    "---",
    "",
    "## 0. Konteks Produk, Ruang Lingkup & Preset Awal",
    "",
    "### A. Definisi Produk & Batasan Bisnis",
    "- [ ] **Tujuan & Masalah Utama:** apa masalah yang diselesaikan, siapa pengguna utamanya, dan metrik keberhasilan MVP?",
    "- [ ] **Ruang Lingkup MVP vs Fase Lanjut:** fitur mana yang wajib masuk rilis pertama, dan mana yang eksplisit ditunda?",
    "- [ ] **Daftar Aktor / Role Bisnis:** siapa saja peran pengguna (mis. publik, user/member, staff, admin) dan apa batas akses masing-masing?",
    "- [ ] **Garis Merah Bisnis (Red Lines):** aturan keras yang tidak boleh dilanggar di seluruh lapisan (mis. kebocoran data sensitif antar-role, konsistensi finansial/transaksi, privasi data).",
    "- [ ] **Daftar Modul Domain Proyek:** pecah sistem menjadi modul bisnis yang jelas (mis. `auth`, `catalog`, `billing`, `orders`, `reporting`).",
    "- [ ] **Integrasi Pihak Ketiga:** payment gateway, OAuth provider, layanan email/SMS/push, object storage (S3/R2/GCS), atau API eksternal apa saja yang dipakai?",
    "- [ ] **Domain Panduan Aktif:** tentukan domain mana saja yang dipakai proyek ini:",
    ...DOMAINS.map(
      (d) => `  - \`${d}\` (**${DOMAIN_META[d].label}** -> \`${DOMAIN_META[d].guideFile}\`): ${DOMAIN_META[d].description}`
    ),
    "",
    "### B. Cek Cepat Preset Siap Pakai (Opsional)",
    "Jika profil proyek cocok dengan salah satu preset berikut, gunakan sebagai titik awal diskusi lalu sesuaikan per bagian:",
    "",
    "| Preset ID | Domain Aktif | Ringkasan Stack |",
    "|---|---|---|",
    ...catalog.presets.map(
      (p) => `| \`${p.config.id}\` | ${p.config.domains.join(", ")} | ${p.config.description} |`
    ),
    "",
    "---",
    "",
    "## 1. Checklist Diskusi `BACKEND`",
    "",
    "*Lewati bagian ini jika domain `backend` tidak aktif (mis. proyek frontend-only atau BaaS murni tanpa custom API).*",
    "",
    "### A. Keputusan Arsitektur & Stack (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "backend"),
    "",
    "### B. Detail Spesifikasi Backend yang Wajib Didefinisikan",
    "- [ ] **Batas Modul & Kepemilikan Data:** modul mana pemilik tabel/entitas apa, dan bagaimana komunikasi tulis antar-modul dilakukan (interface internal, event, atau API)?",
    "- [ ] **Alur Autentikasi, Sesi & Otorisasi:** metode pendaftaran/login per role, masa berlaku sesi/token, kebutuhan 2FA/MFA, RBAC/permissions, serta kebijakan lupa password & rotasi sesi.",
    "- [ ] **Transaksi & Konsistensi:** operasi mana yang wajib atomik dalam 1 transaksi DB, operasi mana yang butuh header `Idempotency-Key`, dan bagaimana penanganan race condition/konkurensi?",
    "- [ ] **Background Jobs & Penjadwalan:** proses asinkron apa saja yang dibutuhkan (email, pemrosesan file, agregasi statistik, penyapu kedaluwarsa, rekonsiliasi) beserta kebijakan retry?",
    "- [ ] **Integrasi Eksternal & Webhook:** bagaimana verifikasi signature webhook, penyimpanan event idempoten, verifikasi ulang status ke provider, dan fallback saat provider lambat/down?",
    "- [ ] **Upload & Pemrosesan File:** jenis file yang diizinkan, batas ukuran, validasi ekstensi & magic bytes, alur Presigned URL ke object storage privat, serta sanitasi/re-encode bila perlu.",
    "- [ ] **Aritmetika Sensitif & Audit Log:** apakah ada perhitungan uang/kuota (wajib integer/decimal anti-float, aturan pembulatan) dan aksi sensitif apa saja yang wajib tercatat di audit log?",
    "- [ ] **Rate Limiting, Error Catalog & Env:** endpoint mana yang butuh rate limit (login, OTP, checkout, upload), daftar kode galat domain (`domain.alasan`), serta daftar konfigurasi environment backend.",
    "",
    "---",
    "",
    "## 2. Checklist Diskusi `KOMUNIKASI LINTAS-DOMAIN (BRIDGES)`",
    "",
    "*Wajib dibahas bila proyek mengaktifkan minimal 2 domain inti (`frontend`, `backend`, `database`). Setiap pilihan di sini otomatis menyinkronkan aturan di kedua sisi.*",
    "",
    "### A. Keputusan Kontrak & Komunikasi (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "bridge"),
    "",
    "### B. Detail Kontrak Bersama yang Wajib Didefinisikan",
    "- [ ] **Strategi Pagination:** endpoint mana memakai Cursor (`cursor`/`limit`) dan mana memakai Offset (`page`/`limit`), plus batas maksimum item per halaman?",
    "- [ ] **Konvensi Tipe Payload:** format ID (UUID v7), format waktu (RFC 3339 UTC), format nominal uang, dan format standar error (`application/problem+json` atau setara).",
    "- [ ] **Kepemilikan & Alur Perubahan Kontrak:** siapa yang mengubah skema OpenAPI/GraphQL/Protobuf, bagaimana versioning (`/v1` -> `/v2`), dan aturan perubahan breaking vs aditif?",
    "- [ ] **Aturan Akses Aset Privat:** apakah gambar/dokumen/media memakai signed URL berumur pendek atau domain aset terpisah tanpa cookie?",
    "",
    "---",
    "",
    "## 3. Checklist Diskusi `FRONTEND`",
    "",
    "*Lewati bagian ini jika domain `frontend` tidak aktif (mis. proyek backend API/service saja).*",
    "",
    "### A. Keputusan Arsitektur & Stack (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "frontend"),
    "",
    "### B. Detail Spesifikasi Frontend yang Wajib Didefinisikan",
    "- [ ] **Peta Host & Daftar Rute:** apakah 1 domain atau multi-subdomain (mis. `app.`, `admin.`, `auth.`), apa saja rute publik vs terproteksi, dan bagaimana role guard + validasi redirect `next`?",
    "- [ ] **Arah Desain & Design System:** palet warna, tipografi, gaya komponen, mode terang/gelap, target responsif (mobile-first vs desktop-dense untuk portal internal), serta target aksesibilitas (WCAG AA & navigasi keyboard).",
    "- [ ] **Keadaan Halaman Wajib:** perilaku loading (skeleton/spinner), empty state (pesan + aksi lanjut), dan pemetaan kode error API ke pesan pengguna tanpa membocorkan detail teknis.",
    "- [ ] **Alur Klien Kritis:** apakah ada form panjang/multi-step, autosave/offline queue (IndexedDB), polling status transaksi, pemutar media, atau render konten dinamis buatan user (Markdown/LaTeX) yang wajib disanitasi ketat?",
    "- [ ] **Batas Shared Package (bila Multi-App / MFE):** paket apa saja yang boleh dibagi antar aplikasi (UI primitif, api-client, auth-session, rich-content) dan larangan import lintas-app.",
    "",
    "---",
    "",
    "## 4. Checklist Diskusi `DATABASE`",
    "",
    "*Lewati bagian ini jika domain `database` tidak aktif.*",
    "",
    "### A. Keputusan Engine, Akses & Integritas (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "database"),
    "",
    "### B. Detail Spesifikasi Database yang Wajib Didefinisikan",
    "- [ ] **Daftar Entitas & Relasi Utama:** tabel inti per modul/skema, relasi FK (`ON DELETE` behavior), dan pemisahan kolom sensitif bila ada.",
    "- [ ] **Matriks Hak Akses & Isolasi:** daftar role DB atau kebijakan RLS per audiens (siapa boleh `SELECT`/`INSERT`/`UPDATE`/`DELETE` pada tabel/kolom mana, serta tabel mana yang *append-only*).",
    "- [ ] **Invarian Kritis di Level DB:** partial unique index (mis. 1 sesi aktif, 1 draft terbuka), `CHECK` constraint nilai status, trigger proteksi imutabilitas, dan kebutuhan row locking (`SELECT ... FOR UPDATE`).",
    "- [ ] **Jalur Panas & Strategi Indeks:** query mana yang paling sering atau paling berat (autosave, pencarian, filter katalog, webhook, agregasi), indeks apa yang dibutuhkan, dan apakah ada tabel ber-write tinggi?",
    "- [ ] **Data Seed & Migrasi:** data awal wajib (role, permission, kategori, akun uji) yang idempoten, serta aturan migrasi aman produksi (expand-contract untuk perubahan breaking).",
    "- [ ] **Kebijakan Retensi, Privasi & Backup:** data mana yang di-soft-delete, hard-delete, atau dianonimisasi saat hapus akun; jadwal backup, target RPO/RTO, dan jadwal uji restore.",
    "",
    "---",
    "",
    "## 5. Checklist Diskusi `OPS & INFRASTRUKTUR`",
    "",
    "*Lewati bagian ini jika domain `ops` tidak aktif.*",
    "",
    "### A. Keputusan Infrastruktur & Secret (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "ops"),
    "",
    "### B. Detail Spesifikasi Ops yang Wajib Didefinisikan",
    "- [ ] **Topologi Server & Jaringan:** jumlah VPS/platform hosting, layanan apa yang berada di jaringan privat (DB, Redis, API internal), dan port/path mana saja yang terbuka ke internet.",
    "- [ ] **Lingkungan & Pemisahan Data:** pembagian environment (`local`, `staging`, `production`), domain tiap environment, dan larangan menyalin data produksi mentah ke lokal/staging.",
    "- [ ] **Inventaris Environment & Secrets:** pemisahan Public Config vs Server Config vs Secret (kunci DB, JWT, `ENC_KEYS`, payment server key), penamaan prefiks di `.env.example`, serta rencana rotasi kunci.",
    "- [ ] **Alur Deploy & Rollback:** urutan langkah deploy (backup singkat -> migrasi DB terpisah -> rollout container/app -> cek `/readyz`), jadwal pemeliharaan, dan langkah rollback tag Docker versi sebelumnya.",
    "- [ ] **Observabilitas & Kapasitas:** rotasi log Docker, endpoint `/healthz` & `/readyz`, metrik/alert kunci (error rate, latency p95, saturasi DB pool, kapasitas disk VPS), serta runbook insiden dasar.",
    "",
    "---",
    "",
    "## 6. Checklist Diskusi `GIT, TIM & RILIS`",
    "",
    "*Lewati bagian ini jika domain `git` tidak aktif.*",
    "",
    "### A. Keputusan Alur Git & Rilis (Opsi `dev-playbook`)",
    ...renderCatalogGroupsForDomain(catalog, "git"),
    "",
    "### B. Detail Spesifikasi Alur Kerja yang Wajib Didefinisikan",
    "- [ ] **Tata Letak Folder Monorepo:** daftar folder root (`frontend/`, `backend/`, `db/`, `contracts/`, `ops/`, `docs/`) dan aturan siapa pemilik/reviewer masing-masing area (`CODEOWNERS` bila multi-role).",
    "- [ ] **Milestone & Rencana Pengerjaan:** urutan fase pengerjaan (M0 fondasi, M1 auth, dst.), gerbang keputusan yang masih `[Terbuka]`, dan definisi siap rilis.",
    "- [ ] **Quality Gate di CI & Gating Produksi:** pemeriksaan wajib per PR (lint, typecheck, test, validasi migrasi/kontrak, scan secret) serta aksi yang wajib menunggu izin eksplisit (buat repo, push besar, tag rilis, deploy produksi).",
    "",
    "---",
    "",
    "## 7. Transisi ke Tahap 2: Menarik Aturan `dev-playbook`",
    "",
    "Setelah seluruh poin di atas selesai didiskusikan, disepakati (`[Putusan]`), dan dokumen spec proyek sudah ditulis:",
    "",
    "1. **Siapkan Formulir Pemilihan:** buka `PLAYBOOK_FORM.md` (atau buat lewat `pnpm dlx github:Ardiyanto24/dev-playbook form`) lalu centang `- [x]` pada domain aktif dan setiap ID modul yang disepakati di Bagian 1 sampai 6.",
    "2. **Pratinjau & Validasi Kompatibilitas (tanpa menulis file):**",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md --dry-run",
    "   ```",
    "3. **Kompilasi Panduan Teknis Final ke Proyek:**",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md",
    "   ```",
    "4. **Tautkan Dokumen Spec di `AGENTS.md`:** pastikan daftar tautan dokumen spec hasil Tahap 1 tercatat rapi di Bagian 1 `AGENTS.md`, dan catat pengecualian teknis (jika ada) pada bagian `## Override Khusus Proyek`.",
    ""
  ];
  return lines.join("\n");
}

// cli/src/commands/kickoff.ts
function runKickoff(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DEV_PLAYBOOK_CATALOG ?? process.env.AGENT_GUIDES_CATALOG ?? resolvePackageRoot();
  const catalog = loadCatalog(catalogDir);
  const targetDir = options.outDir?.trim() ? resolve6(projectRoot, options.outDir.trim()) : projectRoot;
  const checklistPath = join4(targetDir, "SPEC_CHECKLIST.md");
  const formPath = join4(targetDir, "PLAYBOOK_FORM.md");
  const includeForm = !options.checklistOnly;
  const existing = [];
  if (existsSync6(checklistPath)) existing.push(checklistPath);
  if (includeForm && existsSync6(formPath)) existing.push(formPath);
  if (existing.length > 0 && !options.force) {
    io.stderr(
      error(
        `File kickoff sudah ada: ${existing.join(", ")}. Gunakan --force untuk menimpa atau pilih folder lain lewat --out-dir.`
      )
    );
    return 1;
  }
  let checklistContent;
  let formContent = null;
  try {
    checklistContent = generateSpecChecklist(catalog);
    if (includeForm) {
      formContent = generateMarkdownForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        prdPath: options.prd
      });
    }
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }
  mkdirSync3(dirname3(checklistPath), { recursive: true });
  writeFileSync3(checklistPath, checklistContent, "utf8");
  const lines = [
    heading("dev-playbook kickoff ready"),
    success(`Created ${checklistPath} (catalog v${catalog.version})`)
  ];
  if (includeForm && formContent !== null) {
    writeFileSync3(formPath, formContent, "utf8");
    lines.push(success(`Created ${formPath}`));
  }
  if (options.force && existing.length > 0) {
    lines.push(warn(`Overwrote ${existing.length} existing file(s) (--force)`));
  }
  const formArg = options.outDir?.trim() ? `${options.outDir.trim().replace(/\\/g, "/").replace(/\/+$/, "")}/PLAYBOOK_FORM.md` : "PLAYBOOK_FORM.md";
  lines.push(
    "",
    info("Tahap 1: Minta AI coding agent membaca SPEC_CHECKLIST.md untuk memandu diskusi & menulis dokumen spec proyek."),
    info(`Tahap 2: Setelah spec final, centang opsi terpilih di ${formArg} lalu jalankan:`),
    `  pnpm dlx github:Ardiyanto24/dev-playbook init --config ${formArg} --dry-run`,
    `  pnpm dlx github:Ardiyanto24/dev-playbook init --config ${formArg}`
  );
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/list.ts
function runList(options = {}) {
  const io = options.io ?? defaultIO;
  let filterDomain;
  if (options.domain !== void 0) {
    const parsed = ModuleDomainSchema.safeParse(options.domain);
    if (!parsed.success) {
      io.stderr(
        error(
          `Invalid domain "${options.domain}". Valid values: ${MODULE_DOMAINS.join(", ")}`
        )
      );
      return 1;
    }
    filterDomain = parsed.data;
  }
  const catalog = loadCatalog(
    options.catalogDir ?? process.env.DEV_PLAYBOOK_CATALOG ?? process.env.AGENT_GUIDES_CATALOG ?? resolvePackageRoot()
  );
  const modules = filterDomain ? catalog.getModulesByDomain(filterDomain) : catalog.modules;
  if (options.json) {
    const payload = {
      catalogVersion: catalog.version,
      presets: catalog.presets.map((p) => p.config),
      modules: modules.map((m) => ({
        ...m.frontmatter,
        targets: m.fragments.map((f) => f.target)
      }))
    };
    io.stdout(JSON.stringify(payload, null, 2));
    return 0;
  }
  const lines = [];
  if (!filterDomain) {
    lines.push(heading(`Presets (${catalog.presets.length})`));
    if (catalog.presets.length === 0) {
      lines.push(`  ${dim("(none)")}`);
    } else {
      for (const preset of catalog.presets) {
        const domainList = preset.config.domains.join(", ");
        lines.push(`  \u2022 ${subheading(preset.config.id)} - ${preset.config.title}`);
        lines.push(`    ${dim(preset.config.description)} [${domainList}]`);
      }
    }
    lines.push("");
  }
  const targetDomains = filterDomain ? [filterDomain] : MODULE_DOMAINS;
  lines.push(heading(`Modules (${modules.length})`));
  for (const domain of targetDomains) {
    const domainModules = catalog.getModulesByDomain(domain);
    if (domainModules.length === 0) {
      continue;
    }
    lines.push(`
${subheading(domain.toUpperCase())}`);
    for (const group of catalog.getGroupsForDomain(domain)) {
      const groupModules = domainModules.filter((m) => m.frontmatter.group === group);
      lines.push(`  [${group}]`);
      for (const mod of groupModules) {
        lines.push(`    \u2022 ${mod.frontmatter.id} ${dim(`(${mod.frontmatter.title})`)}`);
      }
    }
  }
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/reconfigure.ts
async function runReconfigure(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DEV_PLAYBOOK_CATALOG ?? process.env.AGENT_GUIDES_CATALOG ?? resolvePackageRoot();
  let manifest;
  try {
    manifest = readManifest(projectRoot);
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }
  if (!manifest) {
    io.stderr(
      error(
        `No ${MANIFEST_FILENAME} found in ${projectRoot}. Run "dev-playbook init" first to initialize this project.`
      )
    );
    return 1;
  }
  const catalog = loadCatalog(catalogDir);
  const nonInteractive = Boolean(
    options.yes || options.add || options.remove || options.domains || options.out
  );
  let nextDomains = [...manifest.domains];
  let nextSelected = [...manifest.selected];
  let nextOutDir = manifest.outDir;
  let nextPreset = manifest.preset;
  if (nonInteractive) {
    if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      nextDomains = parsed.domains;
      const activeSet = new Set(nextDomains);
      nextSelected = nextSelected.filter((id) => {
        const mod = catalog.getModule(id);
        return !mod || mod.frontmatter.domain === "bridge" || activeSet.has(mod.frontmatter.domain);
      });
      nextPreset = null;
    }
    const toRemove = new Set(parseCsv(options.remove));
    if (toRemove.size > 0) {
      nextSelected = nextSelected.filter((id) => !toRemove.has(id));
      nextPreset = null;
    }
    const toAdd = parseCsv(options.add);
    if (toAdd.length > 0) {
      nextSelected = Array.from(/* @__PURE__ */ new Set([...nextSelected, ...toAdd]));
      nextPreset = null;
    }
    if (options.out) {
      nextOutDir = normalizeOutDir(options.out);
    }
  } else {
    const wizardResult = await runWizard(catalog, {
      mode: "reconfigure",
      initialSelection: {
        domains: manifest.domains,
        preset: manifest.preset,
        selected: manifest.selected,
        outDir: manifest.outDir
      },
      prompts: options.prompts
    });
    if (!wizardResult) {
      return 1;
    }
    nextDomains = wizardResult.domains;
    nextSelected = wizardResult.selected;
    nextOutDir = normalizeOutDir(wizardResult.outDir);
    nextPreset = wizardResult.preset;
  }
  const resolved = resolveSelection(catalog, {
    activeDomains: nextDomains,
    selectedModuleIds: nextSelected
  });
  if (!resolved.ok) {
    io.stderr(
      [
        error("Failed to resolve updated configuration:"),
        formatResolutionErrors(resolved.errors)
      ].join("\n")
    );
    return 1;
  }
  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId: nextPreset
  });
  const writeResult = writeGeneratedGuides(projectRoot, nextOutDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    schemaVersion: 1,
    catalogVersion: catalog.version,
    outDir: nextOutDir,
    domains: resolved.activeDomains,
    preset: nextPreset,
    selected: resolved.selected,
    resolved: resolved.resolvedIds
  });
  const prevDomainKey = DOMAINS.filter((d) => manifest.domains.includes(d)).join(",");
  const nextDomainKey = DOMAINS.filter((d) => resolved.activeDomains.includes(d)).join(",");
  const domainsChanged = prevDomainKey !== nextDomainKey;
  const outDirChanged = normalizeOutDir(manifest.outDir) !== nextOutDir;
  const lines = [
    heading("dev-playbook reconfigure complete"),
    success(
      `Compiled ${compiled.length} guide(s) in ${nextOutDir}/ (${writeResult.written.length} updated, ${writeResult.unchanged.length} unchanged)`
    ),
    success(`Manifest updated: ${manifestPath}`),
    info("AGENTS.md was not modified.")
  ];
  if (domainsChanged || outDirChanged) {
    lines.push(
      warn(
        `Active domains or output folder changed (${nextDomains.join(", ")} -> ${nextOutDir}/). Please update the guide links in AGENTS.md manually if needed.`
      )
    );
  }
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/commands/update.ts
function runUpdate(options = {}) {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir = options.catalogDir ?? process.env.DEV_PLAYBOOK_CATALOG ?? process.env.AGENT_GUIDES_CATALOG ?? resolvePackageRoot();
  let manifest;
  try {
    manifest = readManifest(projectRoot);
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }
  if (!manifest) {
    io.stderr(
      error(
        `No ${MANIFEST_FILENAME} found in ${projectRoot}. Run "dev-playbook init" first to initialize this project.`
      )
    );
    return 1;
  }
  const catalog = loadCatalog(catalogDir);
  const resolved = resolveSelection(catalog, {
    activeDomains: manifest.domains,
    selectedModuleIds: manifest.selected
  });
  if (!resolved.ok) {
    io.stderr(
      [
        error("Failed to resolve selection from .guides.json:"),
        formatResolutionErrors(resolved.errors)
      ].join("\n")
    );
    return 1;
  }
  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId: manifest.preset
  });
  const writeResult = writeGeneratedGuides(projectRoot, manifest.outDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    ...manifest,
    catalogVersion: catalog.version,
    domains: resolved.activeDomains,
    resolved: resolved.resolvedIds
  });
  io.stdout(
    [
      heading("dev-playbook update complete"),
      success(
        `Re-compiled ${compiled.length} guide(s) in ${manifest.outDir}/ (${writeResult.written.length} updated, ${writeResult.unchanged.length} unchanged)`
      ),
      success(`Manifest updated: ${manifestPath} (catalog v${catalog.version})`),
      info("AGENTS.md was not modified.")
    ].join("\n")
  );
  return 0;
}

// cli/src/core/validator.ts
import { existsSync as existsSync7, readFileSync as readFileSync6, readdirSync as readdirSync2 } from "fs";
import { join as join5, resolve as resolve7 } from "path";
import yaml3 from "js-yaml";
var TRYOUT_LEAK_PATTERNS = [
  { label: "@tryout/", regex: /@tryout\//i },
  { label: "siswa@tryout", regex: /siswa@tryout/i },
  { label: "tryout", regex: /\btryout\b/i },
  { label: "biru-langit", regex: /biru-langit/i },
  { label: "biru langit", regex: /biru\s+langit/i },
  { label: "guru.domain.com", regex: /guru\.domain\.com/i },
  { label: "midtrans", regex: /\bmidtrans\b/i },
  { label: "paket emas", regex: /paket\s+emas/i }
];
function compareText4(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}
function collectFiles2(dir, predicate) {
  if (!existsSync7(dir)) {
    return [];
  }
  const entries = readdirSync2(dir, { withFileTypes: true }).sort(
    (a, b) => compareText4(a.name, b.name)
  );
  const results = [];
  for (const entry of entries) {
    const fullPath = join5(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles2(fullPath, predicate));
    } else if (entry.isFile() && predicate(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}
function scanContextLeakage(filePath, errors) {
  const lines = readFileSync6(filePath, "utf8").replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pattern of TRYOUT_LEAK_PATTERNS) {
      if (pattern.regex.test(line)) {
        errors.push({
          severity: "error",
          code: "context_leakage",
          filePath,
          message: `Line ${i + 1}: forbidden project-specific keyword "${pattern.label}" detected`
        });
      }
    }
  }
}
function validateCatalog(rootDir) {
  const resolvedRoot = resolve7(rootDir);
  const errors = [];
  const warnings = [];
  if (!existsSync7(resolvedRoot)) {
    errors.push({
      severity: "error",
      code: "missing_root",
      filePath: resolvedRoot,
      message: `Catalog root directory does not exist: ${resolvedRoot}`
    });
    return {
      ok: false,
      rootDir: resolvedRoot,
      moduleCount: 0,
      presetCount: 0,
      errors,
      warnings
    };
  }
  const moduleFiles = collectFiles2(join5(resolvedRoot, "modules"), (name) => name.endsWith(".md"));
  const presetFiles = collectFiles2(
    join5(resolvedRoot, "presets"),
    (name) => name.endsWith(".yaml") || name.endsWith(".yml")
  );
  const moduleMap = /* @__PURE__ */ new Map();
  for (const filePath of moduleFiles) {
    scanContextLeakage(filePath, errors);
    try {
      const mod = parseModuleFile(filePath);
      const existing = moduleMap.get(mod.frontmatter.id);
      if (existing) {
        errors.push({
          severity: "error",
          code: "duplicate_module_id",
          filePath,
          message: `Duplicate module ID "${mod.frontmatter.id}" (also defined in ${existing.filePath})`
        });
        continue;
      }
      moduleMap.set(mod.frontmatter.id, mod);
      for (const fragment of mod.fragments) {
        if (fragment.checklist.length === 0) {
          warnings.push({
            severity: "warning",
            code: "empty_checklist",
            filePath,
            message: `Module "${mod.frontmatter.id}" (target: ${fragment.target}) has no checklist items`
          });
        }
      }
    } catch (err) {
      errors.push({
        severity: "error",
        code: "invalid_module",
        filePath,
        message: err instanceof Error ? err.message : String(err)
      });
    }
  }
  const presetMap = /* @__PURE__ */ new Map();
  for (const filePath of presetFiles) {
    scanContextLeakage(filePath, errors);
    try {
      const raw = yaml3.load(readFileSync6(filePath, "utf8"));
      const parsed = PresetSchema.safeParse(raw);
      if (!parsed.success) {
        const details = parsed.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ");
        errors.push({
          severity: "error",
          code: "invalid_preset",
          filePath,
          message: `Invalid preset schema: ${details}`
        });
        continue;
      }
      const existing = presetMap.get(parsed.data.id);
      if (existing) {
        errors.push({
          severity: "error",
          code: "duplicate_preset_id",
          filePath,
          message: `Duplicate preset ID "${parsed.data.id}" (also defined in ${existing.filePath})`
        });
        continue;
      }
      presetMap.set(parsed.data.id, { filePath, config: parsed.data });
    } catch (err) {
      errors.push({
        severity: "error",
        code: "invalid_preset",
        filePath,
        message: err instanceof Error ? err.message : String(err)
      });
    }
  }
  const modules = Array.from(moduleMap.values());
  const presets = Array.from(presetMap.values());
  const representedDomains = new Set(modules.map((m) => m.frontmatter.domain));
  for (const domain of representedDomains) {
    const coreId = domain === "bridge" ? "bridges/conventions/_core" : `${domain}/_core`;
    if (!moduleMap.has(coreId)) {
      errors.push({
        severity: "error",
        code: "missing_core",
        filePath: join5(resolvedRoot, "modules"),
        message: `Missing required core module "${coreId}" for domain "${domain}"`
      });
    }
  }
  const knownRefs = /* @__PURE__ */ new Set();
  for (const mod of modules) {
    knownRefs.add(mod.frontmatter.id);
    for (const cap of mod.frontmatter.provides) {
      knownRefs.add(cap);
    }
  }
  for (const mod of modules) {
    for (const req of mod.frontmatter.requires) {
      if (!knownRefs.has(req)) {
        errors.push({
          severity: "error",
          code: "broken_reference",
          filePath: mod.filePath,
          message: `Module "${mod.frontmatter.id}" requires unknown module or capability "${req}"`
        });
      }
    }
    for (const conflict of mod.frontmatter.conflicts) {
      if (!knownRefs.has(conflict)) {
        errors.push({
          severity: "error",
          code: "broken_reference",
          filePath: mod.filePath,
          message: `Module "${mod.frontmatter.id}" conflicts with unknown module or capability "${conflict}"`
        });
      }
    }
    for (const inc of mod.frontmatter.auto_include) {
      if (!moduleMap.has(inc)) {
        errors.push({
          severity: "error",
          code: "broken_reference",
          filePath: mod.filePath,
          message: `Module "${mod.frontmatter.id}" auto_includes unknown module ID "${inc}"`
        });
      }
    }
  }
  const catalogView = {
    rootDir: resolvedRoot,
    version: "0.0.0",
    modules,
    presets,
    getModule: (id) => moduleMap.get(id),
    getModulesByDomain: (domain) => modules.filter((m) => m.frontmatter.domain === domain),
    getGroupsForDomain: (domain) => Array.from(
      new Set(modules.filter((m) => m.frontmatter.domain === domain).map((m) => m.frontmatter.group))
    ),
    getPreset: (id) => presetMap.get(id)
  };
  for (const preset of presets) {
    const resolved = resolveSelection(catalogView, {
      activeDomains: preset.config.domains,
      selectedModuleIds: preset.config.modules
    });
    if (!resolved.ok) {
      for (const err of resolved.errors) {
        errors.push({
          severity: "error",
          code: "preset_resolution",
          filePath: preset.filePath,
          message: `Preset "${preset.config.id}": ${err.message}`
        });
      }
    }
  }
  return {
    ok: errors.length === 0,
    rootDir: resolvedRoot,
    moduleCount: modules.length,
    presetCount: presets.length,
    errors,
    warnings
  };
}

// cli/src/commands/validate.ts
function runValidate(options = {}) {
  const io = options.io ?? defaultIO;
  const catalogDir = options.catalogDir ?? process.env.DEV_PLAYBOOK_CATALOG ?? process.env.AGENT_GUIDES_CATALOG ?? resolvePackageRoot();
  const report = validateCatalog(catalogDir);
  if (options.json) {
    io.stdout(JSON.stringify(report, null, 2));
    return report.ok ? 0 : 1;
  }
  const lines = [
    heading("Catalog Validation"),
    `  Root: ${report.rootDir}`,
    `  Modules: ${report.moduleCount} | Presets: ${report.presetCount}`
  ];
  if (report.warnings.length > 0) {
    lines.push("", warn(`${report.warnings.length} warning(s):`));
    lines.push(formatValidationIssues(report.warnings));
  }
  if (report.errors.length > 0) {
    lines.push("", error(`${report.errors.length} error(s):`));
    lines.push(formatValidationIssues(report.errors));
    io.stderr(lines.join("\n"));
    return 1;
  }
  lines.push("", success("Catalog is valid with 0 errors."));
  io.stdout(lines.join("\n"));
  return 0;
}

// cli/src/index.ts
function readCliVersion() {
  const { packageJsonPath } = getPackagePaths();
  const parsed = JSON.parse(readFileSync7(packageJsonPath, "utf8"));
  return parsed.version ?? "0.0.0";
}
function createProgram(io = defaultIO) {
  const program = new Command();
  program.name("dev-playbook").description(
    "Modular multi-stack engineering playbook & CLI composer for AI coding agents"
  ).version(readCliVersion());
  program.command("init").description("Initialize guides, .guides.json, and AGENTS.md in the current project").option("-c, --config <path>", "Initialize from PLAYBOOK_FORM.md or playbook.form.yaml").option("-p, --preset <id>", "Use a predefined preset").option("-d, --domains <csv>", "Comma-separated active domains (frontend,backend,database,git,ops)").option("-m, --modules <csv>", "Comma-separated module IDs to select").option("-o, --out <dir>", "Output directory for generated guides (default: docs/guide)").option("--prd <path>", "Path to project PRD/Spec for AGENTS.md (default: docs/PRD.md)").option("-y, --yes", "Run non-interactively without prompts").option("--dry-run", "Validate and preview output without writing files").option("--force-agents", "Overwrite existing AGENTS.md").option("--catalog <dir>", "Override catalog root directory").action(async (opts) => {
    const code = await runInit({
      config: opts.config,
      preset: opts.preset,
      domains: opts.domains,
      modules: opts.modules,
      out: opts.out,
      prd: opts.prd,
      yes: opts.yes,
      dryRun: opts.dryRun,
      forceAgents: opts.forceAgents,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("kickoff").description(
    "Download SPEC_CHECKLIST.md (and PLAYBOOK_FORM.md) to guide Stage 1 spec discussion with AI"
  ).option("-d, --out-dir <dir>", "Target folder for kickoff files (default: current directory)").option("-p, --preset <id>", "Pre-fill PLAYBOOK_FORM.md from a preset").option("--guide-out <dir>", "Default guide output folder written into PLAYBOOK_FORM.md", "docs/guide").option("--prd <path>", "Default PRD/Spec path written into PLAYBOOK_FORM.md", "docs/PRD.md").option("--checklist-only", "Only write SPEC_CHECKLIST.md without PLAYBOOK_FORM.md").option("--force", "Overwrite existing kickoff files").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runKickoff({
      outDir: opts.outDir,
      preset: opts.preset,
      guideOut: opts.guideOut,
      prd: opts.prd,
      checklistOnly: opts.checklistOnly,
      force: opts.force,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("form").description("Generate a fillable PLAYBOOK_FORM.md, playbook.form.yaml, or standalone HTML form").option("-f, --format <format>", "Form format: md, yaml, or web", "md").option("-p, --preset <id>", "Pre-fill form checkboxes from a preset").option("-o, --out <path>", "Output file path").option("--guide-out <dir>", "Default guide output folder written into the form", "docs/guide").option("--prd <path>", "Default PRD/Spec path written into the form", "docs/PRD.md").option("--force", "Overwrite existing form file").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runForm({
      format: opts.format,
      preset: opts.preset,
      out: opts.out,
      guideOut: opts.guideOut,
      prd: opts.prd,
      force: opts.force,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("update").description("Re-compile active guides from .guides.json without touching AGENTS.md").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runUpdate({
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("reconfigure").description("Modify module/domain selection in .guides.json and re-compile guides").option("--add <csv>", "Comma-separated module IDs to add").option("--remove <csv>", "Comma-separated module IDs to remove").option("-d, --domains <csv>", "Comma-separated active domains").option("-o, --out <dir>", "Update output directory").option("-y, --yes", "Run non-interactively without prompts").option("--catalog <dir>", "Override catalog root directory").action(async (opts) => {
    const code = await runReconfigure({
      add: opts.add,
      remove: opts.remove,
      domains: opts.domains,
      out: opts.out,
      yes: opts.yes,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("list").description("List available presets and modules in the catalog").option("-d, --domain <domain>", "Filter modules by domain or bridge").option("--json", "Output machine-readable JSON").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runList({
      domain: opts.domain,
      json: opts.json,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  program.command("validate").description("Validate catalog integrity, preset resolution, and anti-leakage rules").option("--json", "Output machine-readable JSON").option("--catalog <dir>", "Override catalog root directory").action((opts) => {
    const code = runValidate({
      json: opts.json,
      catalogDir: opts.catalog,
      io
    });
    process.exitCode = code;
  });
  return program;
}
async function runCli(argv = process.argv, io = defaultIO) {
  const program = createProgram(io);
  await program.parseAsync(argv);
}
function isDirectEntry() {
  if (!process.argv[1]) {
    return false;
  }
  try {
    return realpathSync(fileURLToPath2(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}
if (isDirectEntry()) {
  runCli().catch((err) => {
    defaultIO.stderr(error(err instanceof Error ? err.message : String(err)));
    process.exitCode = 1;
  });
}
export {
  createProgram,
  runCli
};
