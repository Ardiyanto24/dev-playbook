import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runList } from "../src/commands/list.js";
import { runValidate } from "../src/commands/validate.js";
import { getPackagePaths } from "../src/core/paths.js";
import type { CommandIO } from "../src/ui/format.js";

const { root } = getPackagePaths();
const FIXTURE_CATALOG = join(root, "cli", "tests", "fixtures", "catalog");

const tempDirs: string[] = [];

function createCaptureIO(): { io: CommandIO; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: {
      stdout: (text) => out.push(text),
      stderr: (text) => err.push(text),
    },
    out,
    err,
  };
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe("list command", () => {
  it("lists presets and modules grouped by domain", () => {
    const cap = createCaptureIO();
    const code = runList({ catalogDir: FIXTURE_CATALOG, io: cap.io });
    expect(code).toBe(0);
    const output = cap.out.join("\n");
    expect(output).toContain("mini");
    expect(output).toContain("frontend/framework/next-mini");
    expect(output).toContain("bridges/access/bff-mini");
  });

  it("filters by domain and supports valid --json output", () => {
    const cap = createCaptureIO();
    const code = runList({
      catalogDir: FIXTURE_CATALOG,
      domain: "bridge",
      json: true,
      io: cap.io,
    });
    expect(code).toBe(0);

    const parsed = JSON.parse(cap.out.join("\n")) as {
      presets: Array<{ id: string }>;
      modules: Array<{ id: string; domain: string }>;
    };
    expect(parsed.presets.map((p) => p.id)).toEqual(["mini"]);
    expect(parsed.modules.every((m) => m.domain === "bridge")).toBe(true);
    expect(parsed.modules.map((m) => m.id)).toContain("bridges/access/bff-mini");
  });

  it("returns exit code 1 for an invalid domain filter", () => {
    const cap = createCaptureIO();
    const code = runList({ catalogDir: FIXTURE_CATALOG, domain: "invalid", io: cap.io });
    expect(code).toBe(1);
    expect(cap.err.join("\n")).toContain("Invalid domain");
  });
});

describe("validate command", () => {
  it("returns exit code 0 on a valid catalog", () => {
    const cap = createCaptureIO();
    const code = runValidate({ catalogDir: FIXTURE_CATALOG, io: cap.io });
    expect(code).toBe(0);
    expect(cap.out.join("\n")).toContain("Modules: 9 | Presets: 1");
    expect(cap.out.join("\n")).toContain("0 errors");
  });

  it("returns exit code 1 and reports errors on an invalid catalog", () => {
    const dir = mkdtempSync(join(tmpdir(), "agent-guides-val-cmd-"));
    tempDirs.push(dir);
    cpSync(FIXTURE_CATALOG, dir, { recursive: true });
    writeFileSync(
      join(dir, "modules", "ops", "bad.md"),
      "---\nid: ops/bad\ndomain: ops\ngroup: secrets\ntitle: Bad\ndescription: Leak tryout\norder: 99\n---\n## Bad\nPaket Emas.\n",
      "utf8",
    );

    const cap = createCaptureIO();
    const code = runValidate({ catalogDir: dir, io: cap.io });
    expect(code).toBe(1);
    expect(cap.err.join("\n")).toContain("context_leakage");
  });
});
