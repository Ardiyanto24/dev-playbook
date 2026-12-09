import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { getPackagePaths } from "../src/core/paths.js";
import { parseModuleContent, parseModuleFile } from "../src/core/parser.js";

const { root } = getPackagePaths();
const FIXTURE_MODULES = join(root, "cli", "tests", "fixtures", "catalog", "modules");

describe("parser", () => {
  it("parses a single-target domain module and extracts checklist items", () => {
    const mod = parseModuleFile(join(FIXTURE_MODULES, "frontend", "_core.md"));
    expect(mod.frontmatter.id).toBe("frontend/_core");
    expect(mod.frontmatter.domain).toBe("frontend");
    expect(mod.fragments).toHaveLength(1);

    const fragment = mod.fragments[0]!;
    expect(fragment.target).toBe("frontend");
    expect(fragment.body).toContain("## Prinsip Inti Frontend");
    expect(fragment.body).not.toContain("<!-- checklist -->");
    expect(fragment.checklist).toEqual([
      "Seluruh halaman menampilkan state loading, empty, dan error",
      "Tidak ada HTML mentah tanpa sanitasi",
    ]);
  });

  it("parses a multi-target bridge module with separate bodies and checklists per target", () => {
    const mod = parseModuleFile(join(FIXTURE_MODULES, "bridges", "access", "bff-mini.md"));
    expect(mod.frontmatter.id).toBe("bridges/access/bff-mini");
    expect(mod.frontmatter.domain).toBe("bridge");
    expect(mod.fragments.map((f) => f.target)).toEqual(["frontend", "backend", "ops"]);

    expect(mod.fragments[0]!.body).toContain("## Komunikasi BFF di Frontend");
    expect(mod.fragments[0]!.checklist).toEqual([
      "Tidak ada URL backend privat pada variabel NEXT_PUBLIC_",
    ]);

    expect(mod.fragments[1]!.body).toContain("## Verifikasi Permintaan BFF di Backend");
    expect(mod.fragments[1]!.checklist).toEqual([
      "Middleware memverifikasi identitas layanan BFF",
    ]);

    expect(mod.fragments[2]!.body).toContain("## Isolasi Jaringan BFF di Ops");
    expect(mod.fragments[2]!.checklist).toEqual([
      "Port API backend hanya mengikat jaringan internal container",
    ]);
  });

  it("ignores target and checklist markers inside fenced code blocks", () => {
    const raw = [
      "---",
      "id: backend/example",
      "domain: backend",
      "group: framework",
      "title: Example",
      "description: Example module",
      "order: 10",
      "---",
      "",
      "## Contoh Sintaks",
      "",
      "```markdown",
      "<!-- target: ops -->",
      "<!-- checklist -->",
      "- [ ] Di dalam code fence",
      "```",
      "",
      "<!-- checklist -->",
      "- [ ] Checklist asli",
    ].join("\n");

    const mod = parseModuleContent(raw, "example.md");
    expect(mod.fragments).toHaveLength(1);
    expect(mod.fragments[0]!.target).toBe("backend");
    expect(mod.fragments[0]!.body).toContain("<!-- target: ops -->");
    expect(mod.fragments[0]!.checklist).toEqual(["Checklist asli"]);
  });

  it("rejects a bridge module without any target directive", () => {
    const raw = [
      "---",
      "id: bridges/bad",
      "domain: bridge",
      "group: access",
      "title: Bad Bridge",
      "description: Missing target blocks",
      "order: 10",
      "---",
      "",
      "## Tanpa Target",
      "Isi tanpa target.",
    ].join("\n");

    expect(() => parseModuleContent(raw, "bridges/bad.md")).toThrow(/bridges\/bad\.md/);
  });

  it("rejects unknown target domain with file path in error message", () => {
    const raw = [
      "---",
      "id: bridges/unknown-target",
      "domain: bridge",
      "group: access",
      "title: Unknown Target",
      "description: Invalid target",
      "order: 10",
      "---",
      "",
      "<!-- target: mobile -->",
      "## Mobile",
      "Konten tidak valid.",
    ].join("\n");

    expect(() => parseModuleContent(raw, "bridges/unknown.md")).toThrow(
      /mobile.*bridges\/unknown\.md/,
    );
  });

  it("rejects empty target blocks and duplicate targets", () => {
    const emptyBlock = [
      "---",
      "id: bridges/empty",
      "domain: bridge",
      "group: access",
      "title: Empty",
      "description: Empty target",
      "order: 10",
      "---",
      "",
      "<!-- target: frontend -->",
      "   ",
    ].join("\n");

    expect(() => parseModuleContent(emptyBlock, "bridges/empty.md")).toThrow(/bridges\/empty\.md/);

    const duplicateTarget = [
      "---",
      "id: bridges/dup",
      "domain: bridge",
      "group: access",
      "title: Dup",
      "description: Duplicate target",
      "order: 10",
      "---",
      "",
      "<!-- target: frontend -->",
      "## Satu",
      "Isi 1",
      "",
      "<!-- target: frontend -->",
      "## Dua",
      "Isi 2",
    ].join("\n");

    expect(() => parseModuleContent(duplicateTarget, "bridges/dup.md")).toThrow(/bridges\/dup\.md/);
  });

  it("rejects invalid frontmatter with file path context", () => {
    const badFrontmatter = [
      "---",
      "id: frontend/bad",
      "domain: frontend",
      "order: -5",
      "---",
      "",
      "## Bad",
    ].join("\n");

    expect(() => parseModuleContent(badFrontmatter, "frontend/bad.md")).toThrow(/frontend\/bad\.md/);
  });
});
