import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { compileGuides } from "../src/core/compiler.js";
import {
  MANIFEST_FILENAME,
  readManifest,
  renderAgentsMd,
  writeAgentsMd,
  writeGeneratedGuides,
  writeManifest,
} from "../src/core/generators.js";
import { getPackagePaths } from "../src/core/paths.js";
import { resolveSelection } from "../src/core/resolver.js";

const { root } = getPackagePaths();
const FIXTURE_CATALOG = join(root, "cli", "tests", "fixtures", "catalog");

const tempDirs: string[] = [];

function createTempProject(): string {
  const dir = mkdtempSync(join(tmpdir(), "agent-guides-gen-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("generators", () => {
  it("writes only active compiled guide files into outDir and tracks unchanged files", () => {
    const projectDir = createTempProject();
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const resolved = resolveSelection(catalog, {
      activeDomains: ["frontend", "ops"],
      selectedModuleIds: ["frontend/framework/next-mini"],
    });
    const guides = compileGuides({ resolved, catalogVersion: "0.1.0", presetId: null });

    const first = writeGeneratedGuides(projectDir, "docs/guide", guides);
    expect(first.written).toHaveLength(2);
    expect(first.unchanged).toEqual([]);
    expect(existsSync(join(projectDir, "docs", "guide", "FRONTEND_GUIDE.md"))).toBe(true);
    expect(existsSync(join(projectDir, "docs", "guide", "OPS_GUIDE.md"))).toBe(true);
    expect(existsSync(join(projectDir, "docs", "guide", "BACKEND_GUIDE.md"))).toBe(false);

    const second = writeGeneratedGuides(projectDir, "docs/guide", guides);
    expect(second.written).toEqual([]);
    expect(second.unchanged).toHaveLength(2);
  });

  it("writes and reads .guides.json formatted with 2-space indent and trailing newline", () => {
    const projectDir = createTempProject();
    expect(readManifest(projectDir)).toBeNull();

    const manifestPath = writeManifest(projectDir, {
      schemaVersion: 1,
      catalogVersion: "0.1.0",
      outDir: "custom\\guides/",
      domains: ["ops", "frontend"],
      preset: "mini",
      selected: ["frontend/framework/next-mini"],
      resolved: ["frontend/_core", "frontend/framework/next-mini", "ops/_core"],
    });

    expect(manifestPath).toBe(join(projectDir, MANIFEST_FILENAME));
    const raw = readFileSync(manifestPath, "utf8");
    expect(raw.endsWith("\n")).toBe(true);
    expect(raw).toContain('\n  "schemaVersion": 1,');

    const loaded = readManifest(projectDir);
    expect(loaded).toEqual({
      schemaVersion: 1,
      catalogVersion: "0.1.0",
      outDir: "custom/guides",
      domains: ["frontend", "ops"],
      preset: "mini",
      selected: ["frontend/framework/next-mini"],
      resolved: ["frontend/_core", "frontend/framework/next-mini", "ops/_core"],
    });
  });

  it("creates AGENTS.md once, preserves manual edits unless force=true, and is untouched by guide/manifest updates", () => {
    const projectDir = createTempProject();
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const resolved = resolveSelection(catalog, {
      activeDomains: ["frontend", "backend", "ops"],
      selectedModuleIds: [
        "frontend/framework/next-mini",
        "backend/framework/go-mini",
        "bridges/access/bff-mini",
      ],
    });
    const guides = compileGuides({ resolved, catalogVersion: "0.1.0", presetId: "mini" });

    const created = writeAgentsMd(projectDir, {
      projectName: "demo-app",
      outDir: "docs/guide",
      domains: ["frontend", "backend", "ops"],
      catalogVersion: "0.1.0",
    });
    expect(created.status).toBe("created");

    const agentsContent = readFileSync(created.path, "utf8");
    expect(agentsContent).toContain("# AGENTS.md (demo-app)");
    expect(agentsContent).toContain("[FRONTEND_GUIDE.md](./docs/guide/FRONTEND_GUIDE.md)");
    expect(agentsContent).toContain("[BACKEND_GUIDE.md](./docs/guide/BACKEND_GUIDE.md)");
    expect(agentsContent).toContain("[OPS_GUIDE.md](./docs/guide/OPS_GUIDE.md)");
    expect(agentsContent).toContain("## Override Khusus Proyek");
    expect(agentsContent).not.toContain("{{");

    // Simulate manual user override + subsequent update/reconfigure
    const customized = `${agentsContent}\n- Override: gunakan custom error code untuk endpoint internal.\n`;
    writeFileSync(created.path, customized, "utf8");

    const skipped = writeAgentsMd(projectDir, {
      projectName: "demo-app",
      outDir: "docs/guide",
      domains: ["frontend"],
      catalogVersion: "0.2.0",
    });
    expect(skipped.status).toBe("skipped");
    expect(readFileSync(created.path, "utf8")).toBe(customized);

    // Writing updated guides and manifest never touches AGENTS.md
    writeGeneratedGuides(projectDir, "docs/guide", guides);
    writeManifest(projectDir, {
      schemaVersion: 1,
      catalogVersion: "0.2.0",
      outDir: "docs/guide",
      domains: ["frontend", "backend", "ops"],
      preset: "mini",
      selected: resolved.selected,
      resolved: resolved.resolvedIds,
    });
    expect(readFileSync(created.path, "utf8")).toBe(customized);

    // Explicit force=true overwrites AGENTS.md
    const overwritten = writeAgentsMd(projectDir, {
      projectName: "demo-app",
      outDir: "custom/guide",
      domains: ["frontend"],
      catalogVersion: "0.2.0",
      force: true,
    });
    expect(overwritten.status).toBe("overwritten");
    expect(readFileSync(created.path, "utf8")).toContain("./custom/guide/FRONTEND_GUIDE.md");
  });

  it("renders AGENTS.md cleanly with custom PRD path", () => {
    const rendered = renderAgentsMd({
      projectName: "sample",
      prdPath: "specs/PRD.md",
      outDir: "docs/guide",
      domains: ["frontend"],
      catalogVersion: "0.1.0",
    });
    expect(rendered).toContain("`specs/PRD.md`");
    expect(rendered).not.toContain("{{PRD_PATH}}");
  });
});
