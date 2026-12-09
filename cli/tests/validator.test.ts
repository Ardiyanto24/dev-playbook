import { cpSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getPackagePaths } from "../src/core/paths.js";
import { validateCatalog } from "../src/core/validator.js";

const { root } = getPackagePaths();
const FIXTURE_CATALOG = join(root, "cli", "tests", "fixtures", "catalog");

const tempDirs: string[] = [];

function cloneFixtureCatalog(): string {
  const dir = mkdtempSync(join(tmpdir(), "agent-guides-val-"));
  tempDirs.push(dir);
  cpSync(FIXTURE_CATALOG, dir, { recursive: true });
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("validator", () => {
  it("passes cleanly on the mini fixture catalog", () => {
    const report = validateCatalog(FIXTURE_CATALOG);
    expect(report.ok).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.moduleCount).toBe(9);
    expect(report.presetCount).toBe(1);
  });

  it("fails on broken requires, conflicts, and auto_include references", () => {
    const dir = cloneFixtureCatalog();
    writeFileSync(
      join(dir, "modules", "frontend", "framework", "broken.md"),
      [
        "---",
        "id: frontend/framework/broken",
        "domain: frontend",
        "group: framework",
        "title: Broken",
        "description: Broken refs",
        "order: 99",
        "requires: [missing:cap]",
        "conflicts: [frontend/does-not-exist]",
        "auto_include: [ops/missing-mod]",
        "---",
        "## Broken",
        "Konten.",
        "<!-- checklist -->",
        "- [ ] Item",
      ].join("\n"),
      "utf8",
    );

    const report = validateCatalog(dir);
    expect(report.ok).toBe(false);
    const brokenErrors = report.errors.filter((e) => e.code === "broken_reference");
    expect(brokenErrors).toHaveLength(3);
  });

  it("fails when a preset references an unknown module or violates compatibility rules", () => {
    const dir = cloneFixtureCatalog();
    writeFileSync(
      join(dir, "presets", "bad.yaml"),
      [
        "id: bad",
        "title: Bad Preset",
        "description: Conflicting preset",
        "domains: [frontend, backend, ops]",
        "modules:",
        "  - frontend/framework/spa-mini",
        "  - backend/framework/go-mini",
        "  - bridges/access/bff-mini",
      ].join("\n"),
      "utf8",
    );

    const report = validateCatalog(dir);
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => e.code === "preset_resolution")).toBe(true);
  });

  it("fails when Tryout-specific business keywords leak into modules or presets", () => {
    const dir = cloneFixtureCatalog();
    const leakedMod = join(dir, "modules", "backend", "framework", "leaked.md");
    writeFileSync(
      leakedMod,
      [
        "---",
        "id: backend/framework/leaked",
        "domain: backend",
        "group: framework",
        "title: Leaked",
        "description: Contains Tryout leakage",
        "order: 50",
        "---",
        "## Integrasi Pembayaran",
        "Gunakan gateway Midtrans untuk membeli Paket Emas pada aplikasi Tryout.",
        "<!-- checklist -->",
        "- [ ] Cek akun siswa@tryout dan guru.domain.com",
      ].join("\n"),
      "utf8",
    );

    const leakedPreset = join(dir, "presets", "leaked-preset.yaml");
    writeFileSync(
      leakedPreset,
      [
        "id: leaked-preset",
        "title: Biru Langit Stack",
        "description: Preset dengan tema biru-langit dan paket @tryout/ui",
        "domains: [frontend]",
        "modules: [frontend/framework/next-mini]",
      ].join("\n"),
      "utf8",
    );

    const report = validateCatalog(dir);
    expect(report.ok).toBe(false);
    const leakErrors = report.errors.filter((e) => e.code === "context_leakage");
    expect(leakErrors.length).toBeGreaterThanOrEqual(6);
    expect(leakErrors.some((e) => e.filePath === leakedMod)).toBe(true);
    expect(leakErrors.some((e) => e.filePath === leakedPreset)).toBe(true);
  });

  it("reports missing domain _core and duplicate module IDs without aborting early", () => {
    const dir = mkdtempSync(join(tmpdir(), "agent-guides-val-missing-"));
    tempDirs.push(dir);
    mkdirSync(join(dir, "modules", "git", "branching"), { recursive: true });
    mkdirSync(join(dir, "presets"), { recursive: true });

    const modContent = [
      "---",
      "id: git/branching/trunk",
      "domain: git",
      "group: branching",
      "title: Trunk",
      "description: Trunk",
      "order: 20",
      "---",
      "## Trunk",
      "Konten tanpa checklist.",
    ].join("\n");

    writeFileSync(join(dir, "modules", "git", "branching", "a.md"), modContent, "utf8");
    writeFileSync(join(dir, "modules", "git", "branching", "b.md"), modContent, "utf8");

    const report = validateCatalog(dir);
    expect(report.ok).toBe(false);
    expect(report.errors.some((e) => e.code === "duplicate_module_id")).toBe(true);
    expect(report.errors.some((e) => e.code === "missing_core")).toBe(true);
    expect(report.warnings.some((w) => w.code === "empty_checklist")).toBe(true);
  });
});
