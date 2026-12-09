import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog.js";
import { compileGuides } from "../src/core/compiler.js";
import { getPackagePaths } from "../src/core/paths.js";
import { filterCompatibleOptions, resolveSelection } from "../src/core/resolver.js";
import { validateCatalog } from "../src/core/validator.js";

const { root } = getPackagePaths();

describe("real catalog compatibility matrix (114 modules + 4 presets)", () => {
  const catalog = loadCatalog(root);

  it("validates the complete 114-module catalog with 0 errors and 0 warnings", () => {
    const report = validateCatalog(root);
    expect(report.ok).toBe(true);
    expect(report.moduleCount).toBe(114);
    expect(report.presetCount).toBe(4);
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
  });

  it("maintains symmetric mutual conflicts across all 114 modules", () => {
    for (const mod of catalog.modules) {
      for (const ref of mod.frontmatter.conflicts) {
        const target = catalog.getModule(ref);
        if (!target) continue;
        expect(
          target.frontmatter.conflicts,
          `Asymmetric conflict: "${mod.frontmatter.id}" conflicts with "${ref}", but "${ref}" does not declare conflict back`,
        ).toContain(mod.frontmatter.id);
      }
    }
  });

  it("compiles all 4 presets deterministically (byte-for-byte identical across runs)", () => {
    for (const preset of catalog.presets) {
      const resolved = resolveSelection(catalog, {
        activeDomains: preset.config.domains,
        selectedModuleIds: preset.config.modules,
      });
      expect(resolved.ok, `${preset.config.id}: ${JSON.stringify(resolved.errors)}`).toBe(true);

      const first = compileGuides({
        resolved,
        catalogVersion: catalog.version,
        presetId: preset.config.id,
      });
      const second = compileGuides({
        resolved,
        catalogVersion: catalog.version,
        presetId: preset.config.id,
      });
      expect(first).toEqual(second);
    }
  });

  it("rejects Node-only ORMs and tRPC when Go backend is selected", () => {
    const nodeOnlyModules = [
      "database/access/node-prisma",
      "database/access/node-drizzle",
      "database/access/node-typeorm",
      "database/access/node-kysely",
      "bridges/protocol/trpc",
    ];

    for (const modId of nodeOnlyModules) {
      const res = resolveSelection(catalog, {
        activeDomains: ["frontend", "backend", "database"],
        selectedModuleIds: ["backend/framework/go-echo", "frontend/framework/nextjs", modId],
      });
      expect(res.ok, `Expected Go + ${modId} to fail`).toBe(false);
      expect(
        res.errors.some((e) => e.code === "missing_requirement" && e.target === "lang:node"),
      ).toBe(true);
    }
  });

  it("rejects Go-only data-access and River queue when NestJS backend is selected", () => {
    const goOnlyModules = [
      "database/access/go-sqlc",
      "database/access/go-raw",
      "database/access/go-gorm",
      "database/access/go-ent",
      "database/access/go-query-builder",
      "database/cache-jobs/db-queue-river",
    ];

    for (const modId of goOnlyModules) {
      const res = resolveSelection(catalog, {
        activeDomains: ["backend", "database", "ops"],
        selectedModuleIds: [
          "backend/framework/node-nestjs",
          "database/engine/postgres-vps",
          modId,
        ],
      });
      expect(res.ok, `Expected NestJS + ${modId} to fail`).toBe(false);
      expect(
        res.errors.some((e) => e.code === "missing_requirement" && e.target === "lang:go"),
      ).toBe(true);
    }
  });

  it("rejects Postgres-only features when SQLite engine is selected", () => {
    const pgOnlyModules = [
      "database/isolation/multi-role",
      "database/isolation/rls",
      "database/schema/multi-schema",
      "database/cache-jobs/db-queue-river",
      "database/addons/connection-pooler",
      "database/addons/read-write-split",
      "database/timestamp/db-trigger",
    ];

    for (const modId of pgOnlyModules) {
      const res = resolveSelection(catalog, {
        activeDomains: ["backend", "database", "ops"],
        selectedModuleIds: ["backend/framework/go-chi", "database/engine/sqlite-local", modId],
      });
      expect(res.ok, `Expected SQLite + ${modId} to fail`).toBe(false);
      expect(
        res.errors.some(
          (e) => e.code === "missing_requirement" && e.target === "db:postgres-like",
        ),
      ).toBe(true);
    }
  });

  it("enforces BFF requires Next.js and native-web filters out React/Next.js modules", () => {
    for (const nonBff of ["frontend/framework/react-vite", "frontend/framework/native-web"]) {
      const bffRes = resolveSelection(catalog, {
        activeDomains: ["frontend", "backend", "ops"],
        selectedModuleIds: [nonBff, "backend/framework/go-echo", "bridges/access/bff"],
      });
      expect(bffRes.ok).toBe(false);
      expect(
        bffRes.errors.some(
          (e) => e.code === "missing_requirement" && e.target === "fe:bff-capable",
        ),
      ).toBe(true);
    }

    const reactCandidates = [
      catalog.getModule("frontend/state/rsc-server-fetch")!,
      catalog.getModule("frontend/state/tanstack-query")!,
      catalog.getModule("frontend/state/rhf-zod")!,
      catalog.getModule("frontend/state/global-store")!,
    ];
    const filtered = filterCompatibleOptions(
      catalog,
      ["frontend/framework/native-web"],
      reactCandidates,
      ["frontend"],
    );
    expect(filtered.compatible).toEqual([]);
    expect(filtered.incompatible).toHaveLength(4);

    // Valid native-web stack compiles cleanly
    const nativeValid = resolveSelection(catalog, {
      activeDomains: ["frontend", "git", "ops"],
      selectedModuleIds: [
        "frontend/framework/native-web",
        "frontend/topology/single-app",
        "frontend/styling/css-modules",
        "frontend/testing/light",
        "frontend/deploy/vps-direct",
        "git/branching/trunk-main",
        "git/team/solo",
        "git/versioning/unified",
        "ops/proxy/caddy",
        "ops/secrets/env-vps",
      ],
    });
    expect(nativeValid.ok).toBe(true);
  });

  it("enforces baas-direct requires Supabase + RLS and migration tool requirements", () => {
    const baasWithoutRls = resolveSelection(catalog, {
      activeDomains: ["frontend", "database", "ops"],
      selectedModuleIds: [
        "frontend/framework/nextjs",
        "database/engine/supabase",
        "database/isolation/single-role",
        "bridges/access/baas-direct",
      ],
    });
    expect(baasWithoutRls.ok).toBe(false);
    expect(
      baasWithoutRls.errors.some(
        (e) => e.code === "missing_requirement" && e.target === "database/isolation/rls",
      ),
    ).toBe(true);

    const prismaMigWithoutPrisma = resolveSelection(catalog, {
      activeDomains: ["backend", "database", "ops"],
      selectedModuleIds: [
        "backend/framework/node-nestjs",
        "database/engine/postgres-vps",
        "database/access/node-drizzle",
        "database/migration/prisma-migrate",
      ],
    });
    expect(prismaMigWithoutPrisma.ok).toBe(false);

    const typeormMigWithoutTypeorm = resolveSelection(catalog, {
      activeDomains: ["backend", "database", "ops"],
      selectedModuleIds: [
        "backend/framework/node-nestjs",
        "database/engine/postgres-vps",
        "database/access/node-prisma",
        "database/migration/typeorm-migration",
      ],
    });
    expect(typeormMigWithoutTypeorm.ok).toBe(false);
  });

  it("handles Vercel & Cloudflare auto_include for ops/secrets/platform-managed and partial frontend-only isolation", () => {
    for (const deployMod of ["frontend/deploy/vercel", "frontend/deploy/cloudflare"]) {
      // With ops active -> auto-includes platform-managed
      const withOps = resolveSelection(catalog, {
        activeDomains: ["frontend", "ops"],
        selectedModuleIds: ["frontend/framework/nextjs", deployMod, "ops/proxy/none"],
      });
      expect(withOps.ok).toBe(true);
      expect(withOps.resolvedIds).toContain("ops/secrets/platform-managed");

      // Frontend-only -> omits ops/secrets/platform-managed and emits ONLY FRONTEND_GUIDE.md
      const feOnly = resolveSelection(catalog, {
        activeDomains: ["frontend"],
        selectedModuleIds: ["frontend/framework/nextjs", deployMod],
      });
      expect(feOnly.ok).toBe(true);
      expect(feOnly.resolvedIds).not.toContain("ops/secrets/platform-managed");

      const guides = compileGuides({ resolved: feOnly, catalogVersion: catalog.version });
      expect(guides.map((g) => g.filename)).toEqual(["FRONTEND_GUIDE.md"]);
      expect(guides[0]!.content).not.toContain("OPS_GUIDE.md");
      expect(guides[0]!.content).not.toContain("BACKEND_GUIDE.md");
    }
  });

  it("allows hybrid secret management and multi-select combinations while rejecting exclusive conflicts", () => {
    // Hybrid VPS (env-vps) + Vercel (platform-managed) + combined styling + multi-realtime + DB addons
    const hybrid = resolveSelection(catalog, {
      activeDomains: ["frontend", "backend", "database", "git", "ops"],
      selectedModuleIds: [
        "backend/framework/go-gin",
        "backend/topology/microservices",
        "backend/pattern/clean-architecture",
        "frontend/framework/nextjs",
        "frontend/topology/mfe-shared",
        "frontend/styling/tailwind",
        "frontend/styling/css-modules",
        "frontend/deploy/vercel",
        "frontend/addons/rich-content",
        "frontend/addons/offline-indexeddb",
        "frontend/addons/i18n",
        "bridges/access/direct-api",
        "bridges/protocol/grpc-connect",
        "bridges/realtime/polling",
        "bridges/realtime/sse",
        "bridges/realtime/websocket",
        "bridges/auth/jwt-cookie",
        "database/engine/postgres-vps",
        "database/access/go-sqlc",
        "database/addons/connection-pooler",
        "database/addons/read-write-split",
        "database/addons/audit-log-ledger",
        "database/addons/column-encryption",
        "git/branching/main-staging",
        "git/team/multi-role",
        "git/versioning/scoped",
        "ops/proxy/caddy",
        "ops/secrets/env-vps",
      ],
    });
    expect(hybrid.ok, JSON.stringify(hybrid.errors)).toBe(true);
    expect(hybrid.resolvedIds).toContain("ops/secrets/env-vps");
    expect(hybrid.resolvedIds).toContain("ops/secrets/platform-managed");

    // Exclusive conflicts fail
    const exclusivePairs: Array<[string, string, ("frontend" | "backend" | "database" | "git" | "ops")[]]> = [
      ["frontend/addons/single-locale", "frontend/addons/i18n", ["frontend"]],
      ["git/versioning/unified", "git/versioning/scoped", ["git"]],
      ["ops/secrets/env-vps", "ops/secrets/secret-manager", ["ops"]],
      ["bridges/realtime/none", "bridges/realtime/sse", ["frontend", "backend", "ops"]],
    ];
    for (const [a, b, domains] of exclusivePairs) {
      const conflictRes = resolveSelection(catalog, {
        activeDomains: domains,
        selectedModuleIds: [a, b],
      });
      expect(conflictRes.ok, `Expected conflict between ${a} and ${b}`).toBe(false);
      expect(conflictRes.errors.some((e) => e.code === "conflict")).toBe(true);
    }
  });
});
