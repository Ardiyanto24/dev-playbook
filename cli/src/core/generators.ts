import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import type { CompiledGuide } from "./compiler.js";
import { getPackagePaths } from "./paths.js";
import {
  DOMAINS,
  GuidesManifestSchema,
  getGuideFilename,
  type Domain,
  type GuidesManifest,
} from "./schema.js";

export const MANIFEST_FILENAME = ".guides.json";
export const AGENTS_FILENAME = "AGENTS.md";

const DOMAIN_DESCRIPTIONS: Readonly<Record<Domain, string>> = {
  frontend: "Frontend (UI, komponen, state, testing, deploy)",
  backend: "Backend (API, arsitektur service, runtime, testing)",
  database: "Database (skema, migrasi, isolasi akses, performa)",
  git: "Git & CI/CD (branching, commit, PR, versioning)",
  ops: "Infra & Ops (Docker, reverse proxy, secrets, backup, deploy)",
};

export interface WriteGuidesResult {
  outDirPath: string;
  written: string[];
  unchanged: string[];
}

export interface RenderAgentsOptions {
  projectName?: string;
  prdPath?: string;
  outDir: string;
  domains: readonly Domain[];
  catalogVersion: string;
  templatePath?: string;
}

export interface WriteAgentsOptions extends RenderAgentsOptions {
  force?: boolean;
}

export interface WriteAgentsResult {
  path: string;
  status: "created" | "overwritten" | "skipped";
}

export function normalizeOutDir(outDir: string): string {
  const posix = outDir.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
  return posix.length > 0 ? posix : "docs/guide";
}

export function writeGeneratedGuides(
  projectRoot: string,
  outDir: string,
  guides: readonly CompiledGuide[],
): WriteGuidesResult {
  const normalizedOut = normalizeOutDir(outDir);
  const outDirPath = resolve(projectRoot, normalizedOut);
  mkdirSync(outDirPath, { recursive: true });

  const written: string[] = [];
  const unchanged: string[] = [];

  for (const guide of guides) {
    const filePath = join(outDirPath, guide.filename);
    if (existsSync(filePath)) {
      const existing = readFileSync(filePath, "utf8").replace(/\r\n/g, "\n");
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

export function writeManifest(projectRoot: string, manifest: GuidesManifest): string {
  const activeSet = new Set<Domain>(manifest.domains);
  const normalized: GuidesManifest = GuidesManifestSchema.parse({
    ...manifest,
    outDir: normalizeOutDir(manifest.outDir),
    domains: DOMAINS.filter((d) => activeSet.has(d)),
  });

  const manifestPath = join(resolve(projectRoot), MANIFEST_FILENAME);
  writeFileSync(manifestPath, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
  return manifestPath;
}

export function readManifest(projectRoot: string): GuidesManifest | null {
  const manifestPath = join(resolve(projectRoot), MANIFEST_FILENAME);
  if (!existsSync(manifestPath)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in ${manifestPath}: ${message}`);
  }

  const result = GuidesManifestSchema.safeParse(parsed);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid manifest schema in ${manifestPath}: ${details}`);
  }

  return result.data;
}

export function renderAgentsMd(options: RenderAgentsOptions): string {
  const templatePath =
    options.templatePath ?? join(getPackagePaths().templatesDir, "AGENTS.md.tmpl");
  const template = readFileSync(templatePath, "utf8").replace(/\r\n/g, "\n");

  const normalizedOut = normalizeOutDir(options.outDir);
  const activeSet = new Set<Domain>(options.domains);
  const orderedDomains = DOMAINS.filter((d) => activeSet.has(d));

  const guideLinks = orderedDomains
    .map((domain) => {
      const filename = getGuideFilename(domain);
      return `- [${filename}](./${normalizedOut}/${filename}): ${DOMAIN_DESCRIPTIONS[domain]}`;
    })
    .join("\n");

  const replacements: Record<string, string> = {
    "{{PROJECT_NAME}}": options.projectName ?? "project",
    "{{PRD_PATH}}": options.prdPath ?? "docs/PRD.md",
    "{{OUT_DIR}}": normalizedOut,
    "{{GUIDE_LINKS}}": guideLinks,
    "{{CATALOG_VERSION}}": options.catalogVersion,
  };

  let rendered = template;
  for (const [token, value] of Object.entries(replacements)) {
    rendered = rendered.split(token).join(value);
  }
  return rendered.endsWith("\n") ? rendered : `${rendered}\n`;
}

export function writeAgentsMd(
  projectRoot: string,
  options: WriteAgentsOptions,
): WriteAgentsResult {
  const resolvedRoot = resolve(projectRoot);
  const targetPath = join(resolvedRoot, AGENTS_FILENAME);
  const existed = existsSync(targetPath);

  if (existed && !options.force) {
    return { path: targetPath, status: "skipped" };
  }

  const content = renderAgentsMd({
    ...options,
    projectName: options.projectName ?? basename(resolvedRoot),
  });
  writeFileSync(targetPath, content, "utf8");

  return {
    path: targetPath,
    status: existed ? "overwritten" : "created",
  };
}
