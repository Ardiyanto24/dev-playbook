import { readFileSync } from "node:fs";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { runForm } from "./commands/form.js";
import { runInit } from "./commands/init.js";
import { runKickoff } from "./commands/kickoff.js";
import { runList } from "./commands/list.js";
import { runReconfigure } from "./commands/reconfigure.js";
import { runUpdate } from "./commands/update.js";
import { runValidate } from "./commands/validate.js";
import { getPackagePaths } from "./core/paths.js";
import { defaultIO, error, type CommandIO } from "./ui/format.js";

function readCliVersion(): string {
  const { packageJsonPath } = getPackagePaths();
  const parsed = JSON.parse(readFileSync(packageJsonPath, "utf8")) as { version?: string };
  return parsed.version ?? "0.0.0";
}

export function createProgram(io: CommandIO = defaultIO): Command {
  const program = new Command();

  program
    .name("dev-playbook")
    .description(
      "Modular multi-stack engineering playbook & CLI composer for AI coding agents",
    )
    .version(readCliVersion());

  program
    .command("init")
    .description("Initialize guides, .guides.json, and AGENTS.md in the current project")
    .option("-c, --config <path>", "Initialize from PLAYBOOK_FORM.md or playbook.form.yaml")
    .option("-p, --preset <id>", "Use a predefined preset")
    .option("-d, --domains <csv>", "Comma-separated active domains (frontend,backend,database,git,ops)")
    .option("-m, --modules <csv>", "Comma-separated module IDs to select")
    .option("-o, --out <dir>", "Output directory for generated guides (default: docs/guide)")
    .option("--prd <path>", "Path to project PRD/Spec for AGENTS.md (default: docs/PRD.md)")
    .option("-y, --yes", "Run non-interactively without prompts")
    .option("--dry-run", "Validate and preview output without writing files")
    .option("--force-agents", "Overwrite existing AGENTS.md")
    .option("--catalog <dir>", "Override catalog root directory")
    .action(async (opts) => {
      const code = await runInit({
        config: opts.config,
        preset: opts.preset,
        domains: opts.domains,
        modules: opts.modules,
        out: opts.out,
        prd: opts.prd,
        yes: opts.yes,
        dryRun: opts.dryRun,
        forceAgents: opts.forceAgents,
        catalogDir: opts.catalog,
        io,
      });
      process.exitCode = code;
    });

  program
    .command("kickoff")
    .description(
      "Download SPEC_CHECKLIST.md (and PLAYBOOK_FORM.md) to guide Stage 1 spec discussion with AI",
    )
    .option("-d, --out-dir <dir>", "Target folder for kickoff files (default: current directory)")
    .option("-p, --preset <id>", "Pre-fill PLAYBOOK_FORM.md from a preset")
    .option("--guide-out <dir>", "Default guide output folder written into PLAYBOOK_FORM.md", "docs/guide")
    .option("--prd <path>", "Default PRD/Spec path written into PLAYBOOK_FORM.md", "docs/PRD.md")
    .option("--checklist-only", "Only write SPEC_CHECKLIST.md without PLAYBOOK_FORM.md")
    .option("--force", "Overwrite existing kickoff files")
    .option("--catalog <dir>", "Override catalog root directory")
    .action((opts) => {
      const code = runKickoff({
        outDir: opts.outDir,
        preset: opts.preset,
        guideOut: opts.guideOut,
        prd: opts.prd,
        checklistOnly: opts.checklistOnly,
        force: opts.force,
        catalogDir: opts.catalog,
        io,
      });
      process.exitCode = code;
    });

  program
    .command("form")
    .description("Generate a fillable PLAYBOOK_FORM.md, playbook.form.yaml, or standalone HTML form")
    .option("-f, --format <format>", "Form format: md, yaml, or web", "md")
    .option("-p, --preset <id>", "Pre-fill form checkboxes from a preset")
    .option("-o, --out <path>", "Output file path")
    .option("--guide-out <dir>", "Default guide output folder written into the form", "docs/guide")
    .option("--prd <path>", "Default PRD/Spec path written into the form", "docs/PRD.md")
    .option("--force", "Overwrite existing form file")
    .option("--catalog <dir>", "Override catalog root directory")
    .action((opts) => {
      const code = runForm({
        format: opts.format,
        preset: opts.preset,
        out: opts.out,
        guideOut: opts.guideOut,
        prd: opts.prd,
        force: opts.force,
        catalogDir: opts.catalog,
        io,
      });
      process.exitCode = code;
    });

  program
    .command("update")
    .description("Re-compile active guides from .guides.json without touching AGENTS.md")
    .option("--catalog <dir>", "Override catalog root directory")
    .action((opts) => {
      const code = runUpdate({
        catalogDir: opts.catalog,
        io,
      });
      process.exitCode = code;
    });

  program
    .command("reconfigure")
    .description("Modify module/domain selection in .guides.json and re-compile guides")
    .option("--add <csv>", "Comma-separated module IDs to add")
    .option("--remove <csv>", "Comma-separated module IDs to remove")
    .option("-d, --domains <csv>", "Comma-separated active domains")
    .option("-o, --out <dir>", "Update output directory")
    .option("-y, --yes", "Run non-interactively without prompts")
    .option("--catalog <dir>", "Override catalog root directory")
    .action(async (opts) => {
      const code = await runReconfigure({
        add: opts.add,
        remove: opts.remove,
        domains: opts.domains,
        out: opts.out,
        yes: opts.yes,
        catalogDir: opts.catalog,
        io,
      });
      process.exitCode = code;
    });

  program
    .command("list")
    .description("List available presets and modules in the catalog")
    .option("-d, --domain <domain>", "Filter modules by domain or bridge")
    .option("--json", "Output machine-readable JSON")
    .option("--catalog <dir>", "Override catalog root directory")
    .action((opts) => {
      const code = runList({
        domain: opts.domain,
        json: opts.json,
        catalogDir: opts.catalog,
        io,
      });
      process.exitCode = code;
    });

  program
    .command("validate")
    .description("Validate catalog integrity, preset resolution, and anti-leakage rules")
    .option("--json", "Output machine-readable JSON")
    .option("--catalog <dir>", "Override catalog root directory")
    .action((opts) => {
      const code = runValidate({
        json: opts.json,
        catalogDir: opts.catalog,
        io,
      });
      process.exitCode = code;
    });

  return program;
}

export async function runCli(argv: string[] = process.argv, io: CommandIO = defaultIO): Promise<void> {
  const program = createProgram(io);
  await program.parseAsync(argv);
}

function isDirectEntry(): boolean {
  if (!process.argv[1]) {
    return false;
  }
  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1]);
  } catch {
    return false;
  }
}

if (isDirectEntry()) {
  runCli().catch((err) => {
    defaultIO.stderr(error(err instanceof Error ? err.message : String(err)));
    process.exitCode = 1;
  });
}
