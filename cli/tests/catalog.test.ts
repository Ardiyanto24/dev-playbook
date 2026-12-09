import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { getPackagePaths } from "../src/core/paths.js";

const { root } = getPackagePaths();
const FIXTURE_CATALOG = join(root, "cli", "tests", "fixtures", "catalog");

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "agent-guides-catalog-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("catalog", () => {
  it("loads fixture catalog deterministically and provides query helpers", () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);

    expect(catalog.modules).toHaveLength(9);
    expect(catalog.presets).toHaveLength(1);

    const nextMod = catalog.getModule("frontend/framework/next-mini");
    expect(nextMod?.frontmatter.title).toBe("Next Mini");
    expect(catalog.getModule("nonexistent/id")).toBeUndefined();

    const frontendMods = catalog.getModulesByDomain("frontend");
    expect(frontendMods.map((m) => m.frontmatter.id)).toEqual([
      "frontend/_core",
      "frontend/framework/next-mini",
      "frontend/framework/spa-mini",
    ]);

    expect(catalog.getGroupsForDomain("frontend")).toEqual(["_core", "framework"]);
    expect(catalog.getGroupsForDomain("bridge")).toEqual(["_core", "access"]);

    const preset = catalog.getPreset("mini");
    expect(preset?.config.domains).toEqual(["frontend", "backend", "ops"]);
    expect(catalog.getPreset("unknown")).toBeUndefined();
  });

  it("rejects duplicate module IDs and names both file paths", () => {
    const dir = createTempDir();
    mkdirSync(join(dir, "modules", "frontend", "a"), { recursive: true });
    mkdirSync(join(dir, "modules", "frontend", "b"), { recursive: true });

    const content = [
      "---",
      "id: frontend/dup",
      "domain: frontend",
      "group: framework",
      "title: Dup",
      "description: Duplicate module",
      "order: 10",
      "---",
      "## Dup",
      "Konten duplikat.",
    ].join("\n");

    const fileA = join(dir, "modules", "frontend", "a", "dup.md");
    const fileB = join(dir, "modules", "frontend", "b", "dup.md");
    writeFileSync(fileA, content, "utf8");
    writeFileSync(fileB, content, "utf8");

    expect(() => loadCatalog(dir)).toThrow(/frontend\/dup/);
    try {
      loadCatalog(dir);
    } catch (err) {
      const msg = (err as Error).message;
      expect(msg).toContain(fileA);
      expect(msg).toContain(fileB);
    }
  });

  it("rejects duplicate preset IDs and names both file paths", () => {
    const dir = createTempDir();
    mkdirSync(join(dir, "modules"), { recursive: true });
    mkdirSync(join(dir, "presets"), { recursive: true });

    const presetYaml = [
      "id: dup-preset",
      "title: Dup Preset",
      "description: Duplicate preset",
      "domains: [frontend]",
      "modules: [frontend/_core]",
    ].join("\n");

    const fileA = join(dir, "presets", "a.yaml");
    const fileB = join(dir, "presets", "b.yml");
    writeFileSync(fileA, presetYaml, "utf8");
    writeFileSync(fileB, presetYaml, "utf8");

    expect(() => loadCatalog(dir)).toThrow(/dup-preset/);
    try {
      loadCatalog(dir);
    } catch (err) {
      const msg = (err as Error).message;
      expect(msg).toContain(fileA);
      expect(msg).toContain(fileB);
    }
  });

  it("throws when catalog root directory does not exist", () => {
    expect(() => loadCatalog(join(tmpdir(), "definitely-missing-catalog-dir-xyz"))).toThrow(
      /Catalog root does not exist/,
    );
  });
});
