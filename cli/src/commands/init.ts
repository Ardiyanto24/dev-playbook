import { loadCatalog } from "../core/catalog.js";
import { compileGuides } from "../core/compiler.js";
import {
  normalizeOutDir,
  writeAgentsMd,
  writeGeneratedGuides,
  writeManifest,
} from "../core/generators.js";
import { resolvePackageRoot } from "../core/paths.js";
import { resolveSelection } from "../core/resolver.js";
import { DOMAINS, DomainSchema, type Domain } from "../core/schema.js";
import {
  defaultIO,
  error,
  formatResolutionErrors,
  heading,
  info,
  success,
  warn,
  type CommandIO,
} from "../ui/format.js";
import { runWizard, type PromptAdapter } from "../ui/wizard.js";

export interface InitCommandOptions {
  projectRoot?: string;
  catalogDir?: string;
  preset?: string;
  domains?: string;
  modules?: string;
  out?: string;
  prd?: string;
  yes?: boolean;
  forceAgents?: boolean;
  io?: CommandIO;
  prompts?: PromptAdapter;
}

export function parseCsv(value?: string): string[] {
  if (!value) {
    return [];
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function parseDomainsCsv(value: string): { domains?: Domain[]; error?: string } {
  const rawItems = parseCsv(value);
  if (rawItems.length === 0) {
    return { error: "At least one domain must be provided." };
  }

  const domains: Domain[] = [];
  for (const item of rawItems) {
    const parsed = DomainSchema.safeParse(item);
    if (!parsed.success) {
      return {
        error: `Invalid domain "${item}". Valid domains: ${DOMAINS.join(", ")}`,
      };
    }
    if (!domains.includes(parsed.data)) {
      domains.push(parsed.data);
    }
  }
  return { domains };
}

export async function runInit(options: InitCommandOptions = {}): Promise<number> {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir =
    options.catalogDir ??
    process.env.DEV_PLAYBOOK_CATALOG ??
    process.env.AGENT_GUIDES_CATALOG ??
    resolvePackageRoot();

  const catalog = loadCatalog(catalogDir);
  const nonInteractive = Boolean(
    options.yes || options.preset || options.domains || options.modules,
  );

  let activeDomains: Domain[];
  let selectedModules: string[];
  let presetId: string | null = null;
  let outDir = normalizeOutDir(options.out ?? "docs/guide");

  if (nonInteractive) {
    if (options.preset) {
      const preset = catalog.getPreset(options.preset);
      if (!preset) {
        const available = catalog.presets.map((p) => p.config.id).join(", ") || "(none)";
        io.stderr(error(`Unknown preset "${options.preset}". Available presets: ${available}`));
        return 1;
      }
      presetId = preset.config.id;
      activeDomains = [...preset.config.domains];
      selectedModules = [...preset.config.modules];

      if (options.domains) {
        const parsed = parseDomainsCsv(options.domains);
        if (parsed.error || !parsed.domains) {
          io.stderr(error(parsed.error ?? "Invalid domains"));
          return 1;
        }
        activeDomains = parsed.domains;
      }
      if (options.modules) {
        selectedModules = Array.from(new Set([...selectedModules, ...parseCsv(options.modules)]));
      }
    } else if (options.domains) {
      const parsed = parseDomainsCsv(options.domains);
      if (parsed.error || !parsed.domains) {
        io.stderr(error(parsed.error ?? "Invalid domains"));
        return 1;
      }
      activeDomains = parsed.domains;
      selectedModules = parseCsv(options.modules);
    } else {
      io.stderr(
        error(
          "Non-interactive init requires --preset <id> or --domains <csv> (with optional --modules <csv>).",
        ),
      );
      return 1;
    }
  } else {
    const wizardResult = await runWizard(catalog, {
      mode: "init",
      defaultOutDir: outDir,
      prompts: options.prompts,
    });
    if (!wizardResult) {
      return 1;
    }
    activeDomains = wizardResult.domains;
    selectedModules = wizardResult.selected;
    presetId = wizardResult.preset;
    outDir = normalizeOutDir(wizardResult.outDir);
  }

  const resolved = resolveSelection(catalog, {
    activeDomains,
    selectedModuleIds: selectedModules,
  });

  if (!resolved.ok) {
    io.stderr(
      [error("Failed to resolve module selection:"), formatResolutionErrors(resolved.errors)].join(
        "\n",
      ),
    );
    return 1;
  }

  const compiled = compileGuides({
    resolved,
    catalogVersion: catalog.version,
    presetId,
  });

  const writeResult = writeGeneratedGuides(projectRoot, outDir, compiled);
  const manifestPath = writeManifest(projectRoot, {
    schemaVersion: 1,
    catalogVersion: catalog.version,
    outDir,
    domains: resolved.activeDomains,
    preset: presetId,
    selected: resolved.selected,
    resolved: resolved.resolvedIds,
  });

  const agentsResult = writeAgentsMd(projectRoot, {
    outDir,
    prdPath: options.prd,
    domains: resolved.activeDomains,
    catalogVersion: catalog.version,
    force: Boolean(options.forceAgents),
  });

  const lines: string[] = [
    heading("dev-playbook init complete"),
    success(
      `Generated ${compiled.length} guide(s) in ${outDir}/ (${writeResult.written.length} written, ${writeResult.unchanged.length} unchanged)`,
    ),
    success(`Manifest written: ${manifestPath}`),
  ];

  if (agentsResult.status === "created") {
    lines.push(success(`Created ${agentsResult.path}`));
  } else if (agentsResult.status === "overwritten") {
    lines.push(warn(`Overwrote ${agentsResult.path} (--force-agents)`));
  } else {
    lines.push(info(`Preserved existing ${agentsResult.path} (use --force-agents to overwrite)`));
  }

  io.stdout(lines.join("\n"));
  return 0;
}
