import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runKickoff } from "../src/commands/kickoff.js";
import { loadCatalog } from "../src/core/catalog.js";
import { resolvePackageRoot } from "../src/core/paths.js";
import { generateSpecChecklist } from "../src/core/spec-checklist.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "dev-playbook-kickoff-"));
  tempDirs.push(dir);
  return dir;
}

function captureIO() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (line: string) => out.push(line),
      stderr: (line: string) => err.push(line),
    },
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("SPEC_CHECKLIST generator and kickoff command", () => {
  const root = resolvePackageRoot();
  const catalog = loadCatalog(root);

  it("includes every non-core catalog option and all presets with zero em dashes or leakage", () => {
    const checklist = generateSpecChecklist(catalog);

    expect(checklist).not.toContain("\u2014");
    expect(checklist).toContain("## 0. Konteks Produk, Ruang Lingkup & Preset Awal");
    expect(checklist).toContain("## 1. Checklist Diskusi `BACKEND`");
    expect(checklist).toContain("## 2. Checklist Diskusi `KOMUNIKASI LINTAS-DOMAIN (BRIDGES)`");
    expect(checklist).toContain("## 3. Checklist Diskusi `FRONTEND`");
    expect(checklist).toContain("## 4. Checklist Diskusi `DATABASE`");
    expect(checklist).toContain("## 5. Checklist Diskusi `OPS & INFRASTRUKTUR`");
    expect(checklist).toContain("## 6. Checklist Diskusi `GIT, TIM & RILIS`");
    expect(checklist).toContain("## 7. Transisi ke Tahap 2: Menarik Aturan `dev-playbook`");

    // Every non-core module option in the 114-module catalog must be listed as a discussion option
    const nonCore = catalog.modules.filter((m) => m.frontmatter.group !== "_core");
    expect(nonCore.length).toBeGreaterThanOrEqual(100);
    for (const mod of nonCore) {
      expect(checklist).toContain(`\`${mod.frontmatter.id}\``);
      expect(checklist).toContain(`**${mod.frontmatter.title}**`);
    }

    for (const preset of catalog.presets) {
      expect(checklist).toContain(`\`${preset.config.id}\``);
    }

    // Zero Tryout leakage
    expect(checklist.toLowerCase()).not.toContain("tryout");
    expect(checklist.toLowerCase()).not.toContain("midtrans");
    expect(checklist.toLowerCase()).not.toContain("biru langit");

    // Root committed SPEC_CHECKLIST.md matches generator byte-for-byte
    expect(readFileSync(join(root, "SPEC_CHECKLIST.md"), "utf8")).toBe(checklist);
  });

  it("writes SPEC_CHECKLIST.md and PLAYBOOK_FORM.md via kickoff command and protects existing files", () => {
    const dir = makeTempDir();
    const cap1 = captureIO();
    const code1 = runKickoff({
      projectRoot: dir,
      catalogDir: root,
      preset: "go-nextjs-pg-monolith",
      io: cap1.io,
    });
    expect(code1).toBe(0);
    expect(existsSync(join(dir, "SPEC_CHECKLIST.md"))).toBe(true);
    expect(existsSync(join(dir, "PLAYBOOK_FORM.md"))).toBe(true);
    expect(readFileSync(join(dir, "PLAYBOOK_FORM.md"), "utf8")).toContain(
      "- [x] `backend/framework/go-echo`",
    );

    // Refuses overwrite without --force
    const cap2 = captureIO();
    expect(runKickoff({ projectRoot: dir, catalogDir: root, io: cap2.io })).toBe(1);
    expect(cap2.err.join("\n")).toContain("--force");

    // --checklist-only writes only SPEC_CHECKLIST.md into a custom subfolder
    const cap3 = captureIO();
    expect(
      runKickoff({
        projectRoot: dir,
        catalogDir: root,
        outDir: "docs/discovery",
        checklistOnly: true,
        io: cap3.io,
      }),
    ).toBe(0);
    expect(existsSync(join(dir, "docs", "discovery", "SPEC_CHECKLIST.md"))).toBe(true);
    expect(existsSync(join(dir, "docs", "discovery", "PLAYBOOK_FORM.md"))).toBe(false);
  });
});
