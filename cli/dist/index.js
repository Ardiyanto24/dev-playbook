#!/usr/bin/env node

// cli/src/index.ts
import { readFileSync as readFileSync6 } from "fs";
import { realpathSync } from "fs";
import { fileURLToPath as fileURLToPath2 } from "url";
import { Command } from "commander";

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

// cli/src/ui/wizard.ts
import * as clack from "@clack/prompts";
var WIZARD_DOMAIN_ORDER = [
  "backend",
  "frontend",
  "database",
  "bridge",
  "git",
  "ops"
];
var MULTI_SELECT_GROUPS = /* @__PURE__ */ new Set([
  "frontend/styling",
  "frontend/state",
  "frontend/addons",
  "database/addons",
  "bridge/realtime",
  "ops/secrets"
]);
var DOMAIN_LABELS = {
  frontend: { label: "Frontend", hint: "FRONTEND_GUIDE.md" },
  backend: { label: "Backend", hint: "BACKEND_GUIDE.md" },
  database: { label: "Database", hint: "DATABASE_GUIDE.md" },
  git: { label: "Git & CI/CD", hint: "GIT_GUIDE.md" },
  ops: { label: "Infra & Ops", hint: "OPS_GUIDE.md" }
};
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
      label: DOMAIN_LABELS[domain].label,
      hint: DOMAIN_LABELS[domain].hint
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
    const groups = catalog.getGroupsForDomain(domain).filter((g) => g !== "_core");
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
      const groupKey = `${domain}/${group}`;
      const isMulti = MULTI_SELECT_GROUPS.has(groupKey);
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
    options.yes || options.preset || options.domains || options.modules
  );
  let activeDomains;
  let selectedModules;
  let presetId = null;
  let outDir = normalizeOutDir(options.out ?? "docs/guide");
  if (nonInteractive) {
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
          "Non-interactive init requires --preset <id> or --domains <csv> (with optional --modules <csv>)."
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
    prdPath: options.prd,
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
import { existsSync as existsSync4, readFileSync as readFileSync5, readdirSync as readdirSync2 } from "fs";
import { join as join4, resolve as resolve4 } from "path";
import yaml2 from "js-yaml";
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
  if (!existsSync4(dir)) {
    return [];
  }
  const entries = readdirSync2(dir, { withFileTypes: true }).sort(
    (a, b) => compareText4(a.name, b.name)
  );
  const results = [];
  for (const entry of entries) {
    const fullPath = join4(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles2(fullPath, predicate));
    } else if (entry.isFile() && predicate(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}
function scanContextLeakage(filePath, errors) {
  const lines = readFileSync5(filePath, "utf8").replace(/\r\n/g, "\n").split("\n");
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
  const resolvedRoot = resolve4(rootDir);
  const errors = [];
  const warnings = [];
  if (!existsSync4(resolvedRoot)) {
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
  const moduleFiles = collectFiles2(join4(resolvedRoot, "modules"), (name) => name.endsWith(".md"));
  const presetFiles = collectFiles2(
    join4(resolvedRoot, "presets"),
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
      const raw = yaml2.load(readFileSync5(filePath, "utf8"));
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
        filePath: join4(resolvedRoot, "modules"),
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
  const parsed = JSON.parse(readFileSync6(packageJsonPath, "utf8"));
  return parsed.version ?? "0.0.0";
}
function createProgram(io = defaultIO) {
  const program = new Command();
  program.name("dev-playbook").description(
    "Modular multi-stack engineering playbook & CLI composer for AI coding agents"
  ).version(readCliVersion());
  program.command("init").description("Initialize guides, .guides.json, and AGENTS.md in the current project").option("-p, --preset <id>", "Use a predefined preset").option("-d, --domains <csv>", "Comma-separated active domains (frontend,backend,database,git,ops)").option("-m, --modules <csv>", "Comma-separated module IDs to select").option("-o, --out <dir>", "Output directory for generated guides", "docs/guide").option("--prd <path>", "Path to project PRD/Spec for AGENTS.md", "docs/PRD.md").option("-y, --yes", "Run non-interactively without prompts").option("--force-agents", "Overwrite existing AGENTS.md").option("--catalog <dir>", "Override catalog root directory").action(async (opts) => {
    const code = await runInit({
      preset: opts.preset,
      domains: opts.domains,
      modules: opts.modules,
      out: opts.out,
      prd: opts.prd,
      yes: opts.yes,
      forceAgents: opts.forceAgents,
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
