import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { getPackagePaths } from "../src/core/paths.js";
import { filterCompatibleOptions, resolveSelection } from "../src/core/resolver.js";

const { root } = getPackagePaths();
const FIXTURE_CATALOG = join(root, "cli", "tests", "fixtures", "catalog");

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "agent-guides-resolver-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("resolver", () => {
  it("resolves valid selection with _core, bridge _core, and active auto_include", () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const result = resolveSelection(catalog, {
      activeDomains: ["frontend", "backend", "ops"],
      selectedModuleIds: [
        "frontend/framework/next-mini",
        "backend/framework/go-mini",
        "bridges/access/bff-mini",
      ],
    });

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.resolvedIds).toContain("frontend/_core");
    expect(result.resolvedIds).toContain("backend/_core");
    expect(result.resolvedIds).toContain("ops/_core");
    expect(result.resolvedIds).toContain("bridges/conventions/_core");
    expect(result.resolvedIds).toContain("ops/secrets/platform-mini");
    expect(result.autoIncluded).toContain("ops/secrets/platform-mini");
  });

  it("skips auto_include targeting inactive domains in partial domain mode", () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const result = resolveSelection(catalog, {
      activeDomains: ["frontend"],
      selectedModuleIds: ["frontend/framework/next-mini"],
    });

    expect(result.ok).toBe(true);
    expect(result.resolvedIds).toEqual(["frontend/_core", "frontend/framework/next-mini"]);
    expect(result.resolvedIds).not.toContain("ops/secrets/platform-mini");
    expect(result.resolvedIds).not.toContain("bridges/conventions/_core");
  });

  it("detects conflicts between modules", () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const result = resolveSelection(catalog, {
      activeDomains: ["frontend"],
      selectedModuleIds: ["frontend/framework/next-mini", "frontend/framework/spa-mini"],
    });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === "conflict")).toBe(true);
  });

  it("detects unsatisfied requires via capability tags", () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const result = resolveSelection(catalog, {
      activeDomains: ["frontend", "backend", "ops"],
      selectedModuleIds: [
        "frontend/framework/spa-mini",
        "backend/framework/go-mini",
        "bridges/access/bff-mini",
      ],
    });

    expect(result.ok).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        code: "missing_requirement",
        moduleId: "bridges/access/bff-mini",
        target: "fe:bff-capable",
      }),
    );
  });

  it("detects unknown module IDs and modules from inactive domains", () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const result = resolveSelection(catalog, {
      activeDomains: ["frontend"],
      selectedModuleIds: ["backend/framework/go-mini", "frontend/does-not-exist"],
    });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === "inactive_domain")).toBe(true);
    expect(result.errors.some((e) => e.code === "unknown_module")).toBe(true);
  });

  it("detects cycles in auto_include chains", () => {
    const dir = createTempDir();
    mkdirSync(join(dir, "modules", "frontend"), { recursive: true });

    writeFileSync(
      join(dir, "modules", "frontend", "_core.md"),
      "---\nid: frontend/_core\ndomain: frontend\ngroup: _core\ntitle: Core\ndescription: Core\norder: 10\n---\n## Core\nBody.\n",
      "utf8",
    );
    writeFileSync(
      join(dir, "modules", "frontend", "a.md"),
      "---\nid: frontend/a\ndomain: frontend\ngroup: test\ntitle: A\ndescription: A\norder: 20\nauto_include: [frontend/b]\n---\n## A\nBody.\n",
      "utf8",
    );
    writeFileSync(
      join(dir, "modules", "frontend", "b.md"),
      "---\nid: frontend/b\ndomain: frontend\ngroup: test\ntitle: B\ndescription: B\norder: 21\nauto_include: [frontend/a]\n---\n## B\nBody.\n",
      "utf8",
    );

    const catalog = loadCatalog(dir);
    const result = resolveSelection(catalog, {
      activeDomains: ["frontend"],
      selectedModuleIds: ["frontend/a"],
    });

    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === "auto_include_cycle")).toBe(true);
  });

  it("filters compatible options dynamically for wizard steps", () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);

    // Selecting next-mini makes spa-mini incompatible (conflict), while bff-mini needs lang:go too
    const nextAndSpa = [
      catalog.getModule("frontend/framework/next-mini")!,
      catalog.getModule("frontend/framework/spa-mini")!,
    ];
    const afterNext = filterCompatibleOptions(
      catalog,
      ["frontend/framework/next-mini"],
      nextAndSpa,
      ["frontend"],
    );
    expect(afterNext.compatible.map((m) => m.frontmatter.id)).toEqual([
      "frontend/framework/next-mini",
    ]);
    expect(afterNext.incompatible.map((i) => i.module.frontmatter.id)).toEqual([
      "frontend/framework/spa-mini",
    ]);

    // With spa-mini + go-mini, bff-mini is incompatible due to missing fe:bff-capable
    const bffCandidates = [catalog.getModule("bridges/access/bff-mini")!];
    const withSpa = filterCompatibleOptions(
      catalog,
      ["frontend/framework/spa-mini", "backend/framework/go-mini"],
      bffCandidates,
      ["frontend", "backend", "ops"],
    );
    expect(withSpa.compatible).toEqual([]);
    expect(withSpa.incompatible).toHaveLength(1);
    expect(withSpa.incompatible[0]!.reasons[0]).toContain("fe:bff-capable");

    // With next-mini + go-mini, bff-mini is compatible
    const withNext = filterCompatibleOptions(
      catalog,
      ["frontend/framework/next-mini", "backend/framework/go-mini"],
      bffCandidates,
      ["frontend", "backend", "ops"],
    );
    expect(withNext.compatible.map((m) => m.frontmatter.id)).toEqual(["bridges/access/bff-mini"]);
    expect(withNext.incompatible).toEqual([]);
  });
});
