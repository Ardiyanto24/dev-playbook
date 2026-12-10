import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { loadCatalog } from "../core/catalog.js";
import { generateMarkdownForm } from "../core/form.js";
import { resolvePackageRoot } from "../core/paths.js";
import { generateSpecChecklist } from "../core/spec-checklist.js";
import { defaultIO, error, heading, info, success, warn, type CommandIO } from "../ui/format.js";

export interface KickoffCommandOptions {
  outDir?: string;
  preset?: string;
  guideOut?: string;
  prd?: string;
  checklistOnly?: boolean;
  force?: boolean;
  catalogDir?: string;
  projectRoot?: string;
  io?: CommandIO;
}

export function runKickoff(options: KickoffCommandOptions = {}): number {
  const io = options.io ?? defaultIO;
  const projectRoot = options.projectRoot ?? process.cwd();
  const catalogDir =
    options.catalogDir ??
    process.env.DEV_PLAYBOOK_CATALOG ??
    process.env.AGENT_GUIDES_CATALOG ??
    resolvePackageRoot();

  const catalog = loadCatalog(catalogDir);
  const targetDir = options.outDir?.trim()
    ? resolve(projectRoot, options.outDir.trim())
    : projectRoot;

  const checklistPath = join(targetDir, "SPEC_CHECKLIST.md");
  const formPath = join(targetDir, "PLAYBOOK_FORM.md");
  const includeForm = !options.checklistOnly;

  const existing: string[] = [];
  if (existsSync(checklistPath)) existing.push(checklistPath);
  if (includeForm && existsSync(formPath)) existing.push(formPath);

  if (existing.length > 0 && !options.force) {
    io.stderr(
      error(
        `File kickoff sudah ada: ${existing.join(", ")}. Gunakan --force untuk menimpa atau pilih folder lain lewat --out-dir.`,
      ),
    );
    return 1;
  }

  let checklistContent: string;
  let formContent: string | null = null;
  try {
    checklistContent = generateSpecChecklist(catalog);
    if (includeForm) {
      formContent = generateMarkdownForm(catalog, {
        presetId: options.preset ?? null,
        outDir: options.guideOut,
        prdPath: options.prd,
      });
    }
  } catch (err) {
    io.stderr(error(err instanceof Error ? err.message : String(err)));
    return 1;
  }

  mkdirSync(dirname(checklistPath), { recursive: true });
  writeFileSync(checklistPath, checklistContent, "utf8");

  const lines: string[] = [
    heading("dev-playbook kickoff ready"),
    success(`Created ${checklistPath} (catalog v${catalog.version})`),
  ];

  if (includeForm && formContent !== null) {
    writeFileSync(formPath, formContent, "utf8");
    lines.push(success(`Created ${formPath}`));
  }

  if (options.force && existing.length > 0) {
    lines.push(warn(`Overwrote ${existing.length} existing file(s) (--force)`));
  }

  const formArg = options.outDir?.trim()
    ? `${options.outDir.trim().replace(/\\/g, "/").replace(/\/+$/, "")}/PLAYBOOK_FORM.md`
    : "PLAYBOOK_FORM.md";

  lines.push(
    "",
    info("Tahap 1: Minta AI coding agent membaca SPEC_CHECKLIST.md untuk memandu diskusi & menulis dokumen spec proyek."),
    info(`Tahap 2: Setelah spec final, centang opsi terpilih di ${formArg} lalu jalankan:`),
    `  pnpm dlx github:Ardiyanto24/dev-playbook init --config ${formArg} --dry-run`,
    `  pnpm dlx github:Ardiyanto24/dev-playbook init --config ${formArg}`,
  );

  io.stdout(lines.join("\n"));
  return 0;
}
