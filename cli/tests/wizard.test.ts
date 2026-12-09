import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { getPackagePaths } from "../src/core/paths.js";
import { runWizard, type PromptAdapter, type SelectOption } from "../src/ui/wizard.js";

const { root } = getPackagePaths();
const FIXTURE_CATALOG = join(root, "cli", "tests", "fixtures", "catalog");
const CANCEL = Symbol("cancel");

interface PromptCall {
  kind: "select" | "multiselect" | "text";
  message: string;
  options?: string[];
  initialValue?: string;
  initialValues?: string[];
}

function createMockPrompts(answers: Array<string | string[] | symbol>): {
  adapter: PromptAdapter;
  calls: PromptCall[];
  cancelled: () => boolean;
} {
  let index = 0;
  let wasCancelled = false;
  const calls: PromptCall[] = [];

  const nextAnswer = (): string | string[] | symbol => {
    if (index >= answers.length) {
      throw new Error(`Unexpected prompt #${index + 1} with no scripted answer`);
    }
    return answers[index++]!;
  };

  const adapter: PromptAdapter = {
    intro: () => {},
    outro: () => {},
    note: () => {},
    cancel: () => {
      wasCancelled = true;
    },
    isCancel: (value): value is symbol => value === CANCEL,
    select: async <T extends string>(opts: {
      message: string;
      options: SelectOption<T>[];
      initialValue?: T;
    }) => {
      calls.push({
        kind: "select",
        message: opts.message,
        options: opts.options.map((o) => o.value),
        initialValue: opts.initialValue,
      });
      return nextAnswer() as T | symbol;
    },
    multiselect: async <T extends string>(opts: {
      message: string;
      options: SelectOption<T>[];
      initialValues?: T[];
    }) => {
      calls.push({
        kind: "multiselect",
        message: opts.message,
        options: opts.options.map((o) => o.value),
        initialValues: opts.initialValues,
      });
      return nextAnswer() as T[] | symbol;
    },
    text: async (opts) => {
      calls.push({ kind: "text", message: opts.message, initialValue: opts.initialValue });
      return nextAnswer() as string | symbol;
    },
  };

  return { adapter, calls, cancelled: () => wasCancelled };
}

describe("wizard", () => {
  it("supports preset fast-path in init mode", async () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const mock = createMockPrompts(["preset:mini", "custom/guide"]);

    const result = await runWizard(catalog, { prompts: mock.adapter });
    expect(result).toEqual({
      domains: ["frontend", "backend", "ops"],
      preset: "mini",
      selected: [
        "frontend/framework/next-mini",
        "backend/framework/go-mini",
        "bridges/access/bff-mini",
      ],
      outDir: "custom/guide",
    });
  });

  it("skips irrelevant domain and bridge questions in partial frontend-only mode", async () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const mock = createMockPrompts([
      "custom",
      ["frontend"],
      "frontend/framework/next-mini",
      "docs/guide",
    ]);

    const result = await runWizard(catalog, { prompts: mock.adapter });
    expect(result).toEqual({
      domains: ["frontend"],
      preset: null,
      selected: ["frontend/framework/next-mini"],
      outDir: "docs/guide",
    });

    // Only mode select, domain multiselect, frontend framework select, and outDir text were asked
    expect(mock.calls.map((c) => c.message)).toHaveLength(4);
    expect(mock.calls.some((c) => c.message.includes("[backend]"))).toBe(false);
    expect(mock.calls.some((c) => c.message.includes("[bridge]"))).toBe(false);
    expect(mock.calls.some((c) => c.message.includes("[ops]"))).toBe(false);
  });

  it("dynamically hides incompatible bridge options when spa-mini is selected", async () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    // Order: mode -> domains -> backend/framework -> frontend/framework (spa-mini) -> [bridge skipped because bff-mini requires fe:bff-capable!] -> ops/secrets -> outDir
    const mock = createMockPrompts([
      "custom",
      ["frontend", "backend", "ops"],
      "backend/framework/go-mini",
      "frontend/framework/spa-mini",
      [],
      "docs/guide",
    ]);

    const result = await runWizard(catalog, { prompts: mock.adapter });
    expect(result?.selected).toEqual([
      "backend/framework/go-mini",
      "frontend/framework/spa-mini",
    ]);
    expect(mock.calls.some((c) => c.message.includes("[bridge]"))).toBe(false);
  });

  it("shows compatible bridge options when next-mini + go-mini are selected and pre-selects in reconfigure mode", async () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    // In reconfigure mode: skips preset selector & outDir prompt, pre-selects initial values
    const mock = createMockPrompts([
      ["frontend", "backend", "ops"],
      "backend/framework/go-mini",
      "frontend/framework/next-mini",
      "bridges/access/bff-mini",
      ["ops/secrets/platform-mini"],
    ]);

    const result = await runWizard(catalog, {
      mode: "reconfigure",
      initialSelection: {
        domains: ["frontend", "backend", "ops"],
        selected: ["backend/framework/go-mini", "frontend/framework/next-mini"],
        outDir: "docs/guide",
      },
      prompts: mock.adapter,
    });

    expect(result).toEqual({
      domains: ["frontend", "backend", "ops"],
      preset: null,
      selected: [
        "backend/framework/go-mini",
        "frontend/framework/next-mini",
        "bridges/access/bff-mini",
        "ops/secrets/platform-mini",
      ],
      outDir: "docs/guide",
    });

    // Verify pre-selection passed to prompts
    const feCall = mock.calls.find((c) => c.message.includes("[frontend]"));
    expect(feCall?.initialValue).toBe("frontend/framework/next-mini");
    const bridgeCall = mock.calls.find((c) => c.message.includes("[bridge]"));
    expect(bridgeCall?.options).toEqual(["bridges/access/bff-mini"]);
  });

  it("handles user cancellation cleanly and returns null", async () => {
    const catalog = loadCatalog(FIXTURE_CATALOG);
    const mock = createMockPrompts([CANCEL]);

    const result = await runWizard(catalog, { prompts: mock.adapter });
    expect(result).toBeNull();
    expect(mock.cancelled()).toBe(true);
  });
});
