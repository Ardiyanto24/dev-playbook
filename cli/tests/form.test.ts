import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runForm } from "../src/commands/form.js";
import { runInit } from "../src/commands/init.js";
import { loadCatalog } from "../src/core/catalog.js";
import {
  generateMarkdownForm,
  generateYamlForm,
  parseFormConfig,
} from "../src/core/form.js";
import { resolvePackageRoot } from "../src/core/paths.js";
import { generateWebFormHtml } from "../src/core/web-form.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "dev-playbook-form-"));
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

describe("form generators and config parser", () => {
  const root = resolvePackageRoot();
  const catalog = loadCatalog(root);

  it("generates and round-trip parses PLAYBOOK_FORM.md from a preset", () => {
    const md = generateMarkdownForm(catalog, {
      presetId: "go-nextjs-pg-monolith",
      outDir: "docs/standards",
      prdPath: "docs/spec.md",
    });

    expect(md).not.toContain("\u2014");
    expect(md).toContain("- out_dir: `docs/standards`");
    expect(md).toContain("- prd_path: `docs/spec.md`");
    expect(md).toContain("- [x] `backend/framework/go-echo`");
    expect(md).toContain("- [ ] `backend/framework/node-nestjs`");

    const parsed = parseFormConfig("PLAYBOOK_FORM.md", md);
    expect(parsed.format).toBe("md");
    expect(parsed.outDir).toBe("docs/standards");
    expect(parsed.prdPath).toBe("docs/spec.md");
    expect(parsed.preset).toBe("go-nextjs-pg-monolith");
    expect(parsed.domains).toEqual(["frontend", "backend", "database", "git", "ops"]);

    const preset = catalog.getPreset("go-nextjs-pg-monolith")!;
    expect(new Set(parsed.modules)).toEqual(new Set(preset.config.modules));
  });

  it("generates and round-trip parses playbook.form.yaml from a preset", () => {
    const yamlText = generateYamlForm(catalog, {
      presetId: "nextjs-supabase-mvp",
      outDir: "guides",
      prdPath: "PRD.md",
    });

    expect(yamlText).not.toContain("\u2014");
    const parsed = parseFormConfig("playbook.form.yaml", yamlText);
    expect(parsed.format).toBe("yaml");
    expect(parsed.outDir).toBe("guides");
    expect(parsed.prdPath).toBe("PRD.md");
    expect(parsed.preset).toBe("nextjs-supabase-mvp");
    expect(parsed.domains).toEqual(["frontend", "database", "git", "ops"]);

    const preset = catalog.getPreset("nextjs-supabase-mvp")!;
    expect(new Set(parsed.modules)).toEqual(new Set(preset.config.modules));
  });

  it("ignores unchecked items, fenced code blocks, and free-form notes in Markdown forms", () => {
    const md = [
      "<!-- dev-playbook-form:md -->",
      "- out_dir: `docs/guide`",
      "- [x] `frontend` **Frontend**",
      "- [x] `git` **Git**",
      "- [x] `frontend/framework/nextjs` **Next.js**",
      "- [ ] `backend/framework/go-echo` **Echo**",
      "```markdown",
      "- [x] `backend/framework/node-nestjs`",
      "```",
      "## Catatan Diskusi Tim",
      "- Alasan: pakai Next.js untuk SEO.",
    ].join("\n");

    const parsed = parseFormConfig("PLAYBOOK_FORM.md", md);
    expect(parsed.domains).toEqual(["frontend", "git"]);
    expect(parsed.modules).toEqual(["frontend/framework/nextjs"]);
  });

  it("rejects empty or invalid forms with clear errors", () => {
    expect(() => parseFormConfig("PLAYBOOK_FORM.md", "# Empty\n- [ ] `frontend`\n")).toThrow(
      /tidak memiliki domain/i,
    );
    expect(() => parseFormConfig("playbook.form.yaml", "domains: [invalid_domain]\n")).toThrow(
      /tidak valid/i,
    );
  });

  it("generates self-contained docs/index.html embedding all modules with valid JS and zero em dashes", () => {
    const html = generateWebFormHtml(catalog);
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain('<html lang="id">');
    expect(html).not.toContain("\u2014");
    expect(html).not.toMatch(/<script[^>]+src=/i);

    const jsonMatch = html.match(
      /<script id="catalog-data" type="application\/json">([\s\S]*?)<\/script>/,
    );
    expect(jsonMatch).toBeTruthy();
    const embedded = JSON.parse(jsonMatch![1]!) as {
      allModules: unknown[];
      presets: unknown[];
    };
    expect(embedded.allModules.length).toBe(catalog.modules.length);
    expect(embedded.presets.length).toBe(catalog.presets.length);

    const jsMatch = html.match(/<\/script>\s*<script>([\s\S]*?)<\/script>/);
    expect(jsMatch).toBeTruthy();
    expect(() => new Function(jsMatch![1]!)).not.toThrow();

    // Committed root artifacts stay synchronized with live generators
    expect(readFileSync(join(root, "PLAYBOOK_FORM.md"), "utf8")).toBe(
      generateMarkdownForm(catalog),
    );
    expect(readFileSync(join(root, "playbook.form.yaml"), "utf8")).toBe(
      generateYamlForm(catalog),
    );
    expect(readFileSync(join(root, "docs", "index.html"), "utf8")).toBe(html);
  });
});

describe("CLI form command and init --config / --dry-run", () => {
  const root = resolvePackageRoot();

  it("creates md, yaml, and web forms and protects existing files without --force", () => {
    const dir = makeTempDir();
    const cap1 = captureIO();
    const code1 = runForm({
      format: "md",
      preset: "go-vite-sqlite-lite",
      projectRoot: dir,
      catalogDir: root,
      io: cap1.io,
    });
    expect(code1).toBe(0);
    expect(existsSync(join(dir, "PLAYBOOK_FORM.md"))).toBe(true);

    // Refuses overwrite without --force
    const cap2 = captureIO();
    const code2 = runForm({
      format: "md",
      projectRoot: dir,
      catalogDir: root,
      io: cap2.io,
    });
    expect(code2).toBe(1);
    expect(cap2.err.join("\n")).toContain("--force");

    // Creates YAML & web forms
    const cap3 = captureIO();
    expect(
      runForm({
        format: "yaml",
        preset: "nextjs-supabase-mvp",
        projectRoot: dir,
        catalogDir: root,
        io: cap3.io,
      }),
    ).toBe(0);
    expect(existsSync(join(dir, "playbook.form.yaml"))).toBe(true);

    const cap4 = captureIO();
    expect(
      runForm({
        format: "web",
        projectRoot: dir,
        catalogDir: root,
        io: cap4.io,
      }),
    ).toBe(0);
    expect(existsSync(join(dir, "playbook-form.html"))).toBe(true);
  });

  it("previews without writing files on init --config --dry-run, then compiles on real run", async () => {
    const dir = makeTempDir();
    expect(
      runForm({
        format: "md",
        preset: "nextjs-supabase-mvp",
        guideOut: "docs/custom-guides",
        prd: "docs/PRODUCT_SPEC.md",
        projectRoot: dir,
        catalogDir: root,
        io: captureIO().io,
      }),
    ).toBe(0);

    // Dry run prints preview and creates no guides/manifest/AGENTS.md
    const dryCap = captureIO();
    const dryCode = await runInit({
      config: "PLAYBOOK_FORM.md",
      dryRun: true,
      projectRoot: dir,
      catalogDir: root,
      io: dryCap.io,
    });
    expect(dryCode).toBe(0);
    expect(dryCap.out.join("\n")).toContain("docs/custom-guides/FRONTEND_GUIDE.md");
    expect(dryCap.out.join("\n")).toContain("ops/secrets/platform-managed [auto]");
    expect(existsSync(join(dir, "AGENTS.md"))).toBe(false);
    expect(existsSync(join(dir, ".guides.json"))).toBe(false);
    expect(existsSync(join(dir, "docs", "custom-guides"))).toBe(false);

    // Real init compiles using out_dir & prd_path from the form
    const realCap = captureIO();
    const realCode = await runInit({
      config: "PLAYBOOK_FORM.md",
      projectRoot: dir,
      catalogDir: root,
      io: realCap.io,
    });
    expect(realCode).toBe(0);
    expect(existsSync(join(dir, "docs", "custom-guides", "FRONTEND_GUIDE.md"))).toBe(true);
    expect(existsSync(join(dir, "docs", "custom-guides", "BACKEND_GUIDE.md"))).toBe(false);
    expect(readFileSync(join(dir, "AGENTS.md"), "utf8")).toContain("docs/PRODUCT_SPEC.md");
  });

  it("initializes cleanly from preset-only YAML form", async () => {
    const dir = makeTempDir();
    writeFileSync(
      join(dir, "playbook.form.yaml"),
      ["out_dir: docs/guide", "prd_path: docs/PRD.md", "preset: nestjs-nextjs-pg"].join("\n"),
      "utf8",
    );

    const cap = captureIO();
    const code = await runInit({
      config: "playbook.form.yaml",
      projectRoot: dir,
      catalogDir: root,
      io: cap.io,
    });
    expect(code).toBe(0);
    expect(existsSync(join(dir, "docs", "guide", "BACKEND_GUIDE.md"))).toBe(true);
    expect(existsSync(join(dir, "docs", "guide", "OPS_GUIDE.md"))).toBe(true);
  });
});
