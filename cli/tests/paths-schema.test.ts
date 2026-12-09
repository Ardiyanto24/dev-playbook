import { existsSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import yaml from "js-yaml";
import { describe, expect, it } from "vitest";
import { getPackagePaths, resolvePackageRoot } from "../src/core/paths.js";
import {
  DOMAIN_GUIDE_FILES,
  DOMAINS,
  GuidesManifestSchema,
  ModuleFrontmatterSchema,
  PresetSchema,
  getGuideFilename,
} from "../src/core/schema.js";

describe("paths", () => {
  it("resolves dev-playbook root independent of process.cwd()", () => {
    const originalCwd = process.cwd();
    try {
      process.chdir(tmpdir());
      const root = resolvePackageRoot();
      expect(existsSync(join(root, "package.json"))).toBe(true);
      expect(getPackagePaths(root)).toEqual({
        root,
        modulesDir: join(root, "modules"),
        presetsDir: join(root, "presets"),
        templatesDir: join(root, "templates"),
        packageJsonPath: join(root, "package.json"),
      });
    } finally {
      process.chdir(originalCwd);
    }
  });

  it("resolves identically from cli/src and cli/dist entry locations", () => {
    const root = resolvePackageRoot();
    const fromSrc = resolvePackageRoot(pathToFileURL(join(root, "cli", "src", "core", "paths.ts")).href);
    const fromDist = resolvePackageRoot(pathToFileURL(join(root, "cli", "dist", "index.js")).href);
    expect(fromSrc).toBe(root);
    expect(fromDist).toBe(root);
  });

  it("throws when package root cannot be found", () => {
    const outsideUrl = pathToFileURL(join(tmpdir(), "nonexistent", "index.js")).href;
    expect(() => resolvePackageRoot(outsideUrl)).toThrow(/Could not locate dev-playbook/);
  });
});

describe("schema", () => {
  it("maps all 5 domains to their guide filenames", () => {
    expect(DOMAINS).toEqual(["frontend", "backend", "database", "git", "ops"]);
    expect(DOMAIN_GUIDE_FILES).toEqual({
      frontend: "FRONTEND_GUIDE.md",
      backend: "BACKEND_GUIDE.md",
      database: "DATABASE_GUIDE.md",
      git: "GIT_GUIDE.md",
      ops: "OPS_GUIDE.md",
    });
    expect(getGuideFilename("frontend")).toBe("FRONTEND_GUIDE.md");
    expect(getGuideFilename("ops")).toBe("OPS_GUIDE.md");
  });

  it("validates module frontmatter with defaults and rejects invalid fields", () => {
    const parsed = ModuleFrontmatterSchema.parse({
      id: "backend/framework/go-echo",
      domain: "backend",
      group: "framework",
      title: "Go + Echo",
      description: "Thin HTTP layer using Echo",
      order: 20,
      provides: ["lang:go"],
    });

    expect(parsed.requires).toEqual([]);
    expect(parsed.conflicts).toEqual([]);
    expect(parsed.auto_include).toEqual([]);
    expect(parsed.provides).toEqual(["lang:go"]);

    expect(
      ModuleFrontmatterSchema.safeParse({
        id: "backend/framework/go-echo",
        domain: "unknown",
        group: "framework",
        title: "Go",
        description: "desc",
        order: 10,
      }).success,
    ).toBe(false);

    expect(
      ModuleFrontmatterSchema.safeParse({
        id: "backend/framework/go-echo",
        domain: "backend",
        group: "framework",
        title: "Go",
        description: "desc",
        order: 10,
        unknownKey: true,
      }).success,
    ).toBe(false);
  });

  it("validates preset configs and rejects duplicate or empty domains", () => {
    const preset = PresetSchema.parse({
      id: "nextjs-supabase-mvp",
      title: "Next.js + Supabase MVP",
      description: "4-domain BaaS stack without custom backend",
      domains: ["frontend", "database", "git", "ops"],
      modules: ["frontend/framework/nextjs", "database/engine/supabase"],
    });
    expect(preset.domains).toHaveLength(4);

    expect(
      PresetSchema.safeParse({
        id: "dup",
        title: "Dup",
        description: "Dup",
        domains: ["frontend", "frontend"],
        modules: ["frontend/framework/nextjs"],
      }).success,
    ).toBe(false);

    expect(
      PresetSchema.safeParse({
        id: "empty",
        title: "Empty",
        description: "Empty",
        domains: [],
        modules: ["frontend/framework/nextjs"],
      }).success,
    ).toBe(false);
  });

  it("validates .guides.json manifests with nullable preset", () => {
    const manifest = GuidesManifestSchema.parse({
      schemaVersion: 1,
      catalogVersion: "0.1.0",
      outDir: "docs/guide",
      domains: ["frontend", "git"],
      preset: null,
      selected: ["frontend/framework/nextjs"],
      resolved: ["frontend/_core", "frontend/framework/nextjs", "git/_core"],
    });
    expect(manifest.preset).toBeNull();

    expect(
      GuidesManifestSchema.safeParse({
        schemaVersion: 2,
        catalogVersion: "0.1.0",
        outDir: "docs/guide",
        domains: ["frontend"],
        preset: "mini",
        selected: [],
        resolved: ["frontend/_core"],
      }).success,
    ).toBe(false);
  });
});

describe("fixtures and AGENTS.md template", () => {
  it("keeps AGENTS.md.tmpl placeholders and override section intact", () => {
    const { templatesDir } = getPackagePaths();
    const content = readFileSync(join(templatesDir, "AGENTS.md.tmpl"), "utf8");
    for (const token of [
      "{{PROJECT_NAME}}",
      "{{PRD_PATH}}",
      "{{OUT_DIR}}",
      "{{GUIDE_LINKS}}",
      "{{CATALOG_VERSION}}",
      "## Override Khusus Proyek",
    ]) {
      expect(content).toContain(token);
    }
  });

  it("validates all mini fixture modules and preset against core schemas", () => {
    const { root } = getPackagePaths();
    const fixtureRoot = join(root, "cli", "tests", "fixtures", "catalog");

    const collectMarkdown = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) return collectMarkdown(full);
        return entry.name.endsWith(".md") ? [full] : [];
      });

    const moduleFiles = collectMarkdown(join(fixtureRoot, "modules"));
    expect(moduleFiles.length).toBeGreaterThanOrEqual(5);

    const parsedModules = moduleFiles.map((file) => {
      const parsed = matter(readFileSync(file, "utf8"));
      return ModuleFrontmatterSchema.parse(parsed.data);
    });

    expect(parsedModules.some((m) => m.group === "_core")).toBe(true);
    expect(parsedModules.some((m) => m.domain === "bridge")).toBe(true);
    expect(parsedModules.some((m) => m.provides.length > 0)).toBe(true);
    expect(parsedModules.some((m) => m.requires.length > 0)).toBe(true);
    expect(parsedModules.some((m) => m.conflicts.length > 0)).toBe(true);
    expect(parsedModules.some((m) => m.auto_include.length > 0)).toBe(true);

    const presetRaw = yaml.load(readFileSync(join(fixtureRoot, "presets", "mini.yaml"), "utf8"));
    const preset = PresetSchema.parse(presetRaw);
    expect(preset.id).toBe("mini");
  });
});
