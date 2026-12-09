import yaml from "js-yaml";
import { z } from "zod";
import type { Catalog } from "./catalog.js";
import type { ParsedModule } from "./parser.js";
import {
  DOMAIN_META,
  DOMAIN_SECTION_ORDER,
  formatRequirementLabel,
  getGroupMeta,
  sortGroupNames,
} from "./groups.js";
import { normalizeOutDir } from "./generators.js";
import { DOMAINS, DomainSchema, type Domain } from "./schema.js";

export interface FormGenerationOptions {
  presetId?: string | null;
  outDir?: string;
  prdPath?: string;
}

export interface ParsedFormConfig {
  format: "md" | "yaml";
  preset: string | null;
  domains: Domain[];
  modules: string[];
  outDir?: string;
  prdPath?: string;
}

const YamlFormConfigSchema = z
  .object({
    preset: z.string().trim().nullable().optional(),
    domains: z.array(DomainSchema).optional(),
    modules: z.array(z.string().trim().min(1)).optional(),
    out_dir: z.string().trim().min(1).optional(),
    outDir: z.string().trim().min(1).optional(),
    prd_path: z.string().trim().min(1).optional(),
    prdPath: z.string().trim().min(1).optional(),
  })
  .strict();

function getInitialSelection(
  catalog: Catalog,
  presetId?: string | null,
): { preset: string | null; domains: Set<Domain>; modules: Set<string> } {
  if (presetId) {
    const preset = catalog.getPreset(presetId);
    if (!preset) {
      const available = catalog.presets.map((p) => p.config.id).join(", ");
      throw new Error(`Unknown preset "${presetId}". Available presets: ${available}`);
    }
    return {
      preset: preset.config.id,
      domains: new Set<Domain>(preset.config.domains),
      modules: new Set<string>(preset.config.modules),
    };
  }
  return {
    preset: null,
    domains: new Set<Domain>(DOMAINS),
    modules: new Set<string>(),
  };
}

function formatModuleNotes(mod: ParsedModule): string {
  const notes: string[] = [];
  if (mod.frontmatter.requires.length > 0) {
    const reqs = mod.frontmatter.requires.map(formatRequirementLabel).join(", ");
    notes.push(`Syarat: ${reqs}`);
  }
  if (mod.frontmatter.auto_include.length > 0) {
    const autos = mod.frontmatter.auto_include.map((id) => `\`${id}\``).join(", ");
    notes.push(`Otomatis tambah: ${autos}`);
  }
  return notes.length > 0 ? ` *(${notes.join(" | ")})*` : "";
}

export function generateMarkdownForm(
  catalog: Catalog,
  options: FormGenerationOptions = {},
): string {
  const outDir = normalizeOutDir(options.outDir ?? "docs/guide");
  const prdPath = options.prdPath ?? "docs/PRD.md";
  const initial = getInitialSelection(catalog, options.presetId);

  const lines: string[] = [
    `<!-- dev-playbook-form:md | catalog v${catalog.version} -->`,
    `<!-- Dihasilkan otomatis dari katalog dev-playbook (${catalog.modules.length} modul, ${catalog.presets.length} preset). -->`,
    "",
    "# Formulir Pemilihan Standar Proyek (`dev-playbook`)",
    "",
    "Gunakan dokumen ini sebagai **bahan diskusi arsitektur awal** bersama tim atau AI coding agent sebelum mengompilasi panduan proyek.",
    "",
    "## Cara Menggunakan Formulir Ini",
    "",
    "1. Tentukan **Domain Aktif** dan centang opsi yang disepakati dengan mengubah `- [ ]` menjadi `- [x]`.",
    "2. Jika ingin mulai cepat, lihat tabel **Preset Cepat** di bawah atau jalankan `pnpm dlx github:Ardiyanto24/dev-playbook form --preset <id>` agar kotak centang langsung terisi dari preset lalu sesuaikan seperlunya.",
    "3. Uji kompatibilitas dan lihat pratinjau file yang akan dibuat (tanpa menulis file apa pun):",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md --dry-run",
    "   ```",
    "4. Setelah kombinasi disepakati, hasilkan panduan ke proyek:",
    "   ```bash",
    "   pnpm dlx github:Ardiyanto24/dev-playbook init --config PLAYBOOK_FORM.md",
    "   ```",
    "",
    "---",
    "",
    "## Pengaturan Proyek",
    "",
    "Edit nilai di dalam backtick jika berbeda dari default:",
    "",
    `- out_dir: \`${outDir}\``,
    `- prd_path: \`${prdPath}\``,
    `- preset: \`${initial.preset ?? ""}\` *(opsional: isi ID preset hanya jika tidak mencentang modul manual di bawah)*`,
    "",
    "---",
    "",
    "## Referensi Preset Cepat",
    "",
    "| Preset ID | Domain Aktif | Ringkasan Stack |",
    "|---|---|---|",
  ];

  for (const preset of catalog.presets) {
    lines.push(
      `| \`${preset.config.id}\` | ${preset.config.domains.join(", ")} | ${preset.config.description} |`,
    );
  }

  lines.push(
    "",
    "---",
    "",
    "## Domain Aktif",
    "",
    "Centang domain yang digunakan proyek ini. Modul `_core` setiap domain aktif otomatis disertakan saat kompilasi.",
    "",
  );

  for (const domain of DOMAINS) {
    const meta = DOMAIN_META[domain];
    const mark = initial.domains.has(domain) ? "x" : " ";
    lines.push(`- [${mark}] \`${domain}\` **${meta.label}** (${meta.hint}): ${meta.description}`);
  }

  let sectionNum = 1;
  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groups = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
    if (groups.length === 0) continue;

    lines.push("", "---", "", `## ${sectionNum}. ${domainMeta.label}`, "");
    sectionNum += 1;

    if (domain === "bridge") {
      lines.push(
        "Pilih bagian ini jika proyek memakai minimal 2 domain inti (`frontend`, `backend`, `database`). Modul `bridges/conventions/_core` otomatis disertakan bila ada bridge aktif.",
      );
    } else {
      lines.push(
        `Modul wajib \`${domain}/_core\` otomatis ikut saat domain \`${domain}\` aktif. Output: \`${domainMeta.guideFile}\`.`,
      );
    }

    for (const group of groups) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog
        .getModulesByDomain(domain)
        .filter((m) => m.frontmatter.group === group);
      if (mods.length === 0) continue;

      const modeLabel = groupMeta.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
      lines.push("", `### ${groupMeta.title} (${modeLabel})`, "", `${groupMeta.description}`, "");

      for (const mod of mods) {
        const mark = initial.modules.has(mod.frontmatter.id) ? "x" : " ";
        const notes = formatModuleNotes(mod);
        lines.push(
          `- [${mark}] \`${mod.frontmatter.id}\` **${mod.frontmatter.title}**: ${mod.frontmatter.description}${notes}`,
        );
      }
    }
  }

  lines.push(
    "",
    "---",
    "",
    "## Catatan Diskusi Tim (Opsional)",
    "",
    "Bagian ini diabaikan oleh CLI. Gunakan untuk mencatat alasan pemilihan stack, batasan proyek, atau catatan keputusan arsitektur.",
    "",
    "- Alasan pemilihan stack utama:",
    "- Pengecualian atau catatan khusus untuk `AGENTS.md`:",
    "",
  );

  return lines.join("\n");
}

export function generateYamlForm(
  catalog: Catalog,
  options: FormGenerationOptions = {},
): string {
  const outDir = normalizeOutDir(options.outDir ?? "docs/guide");
  const prdPath = options.prdPath ?? "docs/PRD.md";
  const initial = getInitialSelection(catalog, options.presetId);

  const lines: string[] = [
    `# dev-playbook-form:yaml | catalog v${catalog.version}`,
    `# Dihasilkan otomatis dari katalog dev-playbook (${catalog.modules.length} modul, ${catalog.presets.length} preset).`,
    "# Cara pakai:",
    "#   1. Hapus tanda komentar (#) pada modul yang ingin dipakai (atau isi field preset).",
    "#   2. Preview: pnpm dlx github:Ardiyanto24/dev-playbook init --config playbook.form.yaml --dry-run",
    "#   3. Compile: pnpm dlx github:Ardiyanto24/dev-playbook init --config playbook.form.yaml",
    "",
    `out_dir: ${outDir}`,
    `prd_path: ${prdPath}`,
    "",
    "# Opsional: isi salah satu preset di bawah jika tidak memilih modules manual:",
    ...catalog.presets.map((p) => `#   - ${p.config.id}: ${p.config.description}`),
    `preset: ${initial.preset ? initial.preset : "null"}`,
    "",
    "domains:",
  ];

  for (const domain of DOMAINS) {
    const prefix = initial.domains.has(domain) ? "  - " : "  # - ";
    lines.push(`${prefix}${domain} # ${DOMAIN_META[domain].hint}`);
  }

  lines.push("", "modules:");

  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groups = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
    if (groups.length === 0) continue;

    lines.push("", `  # === ${domainMeta.label} ===`);

    for (const group of groups) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog
        .getModulesByDomain(domain)
        .filter((m) => m.frontmatter.group === group);
      if (mods.length === 0) continue;

      const modeLabel = groupMeta.multiple ? "multi-select" : "pilih 1";
      lines.push(`  # ${groupMeta.title} (${modeLabel})`);

      for (const mod of mods) {
        const prefix = initial.modules.has(mod.frontmatter.id) ? "  - " : "  # - ";
        const reqSuffix =
          mod.frontmatter.requires.length > 0
            ? ` [syarat: ${mod.frontmatter.requires.join(", ")}]`
            : "";
        lines.push(`${prefix}${mod.frontmatter.id} # ${mod.frontmatter.title}${reqSuffix}`);
      }
    }
  }

  lines.push("");
  return lines.join("\n");
}

function stripFencedCodeBlocks(content: string): string {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let inFence = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) {
      out.push(line);
    }
  }
  return out.join("\n");
}

function parseMarkdownForm(content: string, sourceLabel: string): ParsedFormConfig {
  const cleaned = stripFencedCodeBlocks(content);
  const lines = cleaned.split("\n");

  let outDir: string | undefined;
  let prdPath: string | undefined;
  let preset: string | null = null;
  const domains: Domain[] = [];
  const modules: string[] = [];
  const domainSet = new Set<string>(DOMAINS);

  const settingRe = /^-\s+(out_dir|prd_path|preset)\s*:\s*`([^`]*)`/i;
  const checkedItemRe = /^-\s+\[[xX]\]\s+`([^`]+)`/;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    const settingMatch = settingRe.exec(line);
    if (settingMatch) {
      const key = settingMatch[1]!.toLowerCase();
      const value = settingMatch[2]!.trim();
      if (key === "out_dir" && value.length > 0) {
        outDir = normalizeOutDir(value);
      } else if (key === "prd_path" && value.length > 0) {
        prdPath = value;
      } else if (key === "preset" && value.length > 0 && value.toLowerCase() !== "null") {
        preset = value;
      }
      continue;
    }

    const checkMatch = checkedItemRe.exec(line);
    if (checkMatch) {
      const token = checkMatch[1]!.trim();
      if (domainSet.has(token)) {
        if (!domains.includes(token as Domain)) {
          domains.push(token as Domain);
        }
      } else if (token.includes("/")) {
        if (!modules.includes(token)) {
          modules.push(token);
        }
      }
    }
  }

  if (domains.length === 0 && !preset) {
    throw new Error(
      `Formulir Markdown ${sourceLabel} tidak memiliki domain yang dicentang (- [x] \`domain\`) maupun preset.`,
    );
  }

  return {
    format: "md",
    preset,
    domains,
    modules,
    outDir,
    prdPath,
  };
}

function parseYamlForm(content: string, sourceLabel: string): ParsedFormConfig {
  let raw: unknown;
  try {
    raw = yaml.load(content);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Gagal membaca YAML di ${sourceLabel}: ${msg}`);
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`Isi ${sourceLabel} harus berupa objek YAML yang valid.`);
  }

  const parsed = YamlFormConfigSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".") || "root"}: ${i.message}`)
      .join("; ");
    throw new Error(`Konfigurasi form tidak valid di ${sourceLabel}: ${issues}`);
  }

  const data = parsed.data;
  const preset = data.preset && data.preset.length > 0 ? data.preset : null;
  const domains = data.domains ?? [];
  const modules = data.modules ?? [];

  if (domains.length === 0 && !preset) {
    throw new Error(
      `Konfigurasi YAML ${sourceLabel} harus mengisi minimal satu item di "domains" atau menentukan "preset".`,
    );
  }

  const rawOutDir = data.out_dir ?? data.outDir;
  const rawPrdPath = data.prd_path ?? data.prdPath;

  return {
    format: "yaml",
    preset,
    domains,
    modules,
    outDir: rawOutDir ? normalizeOutDir(rawOutDir) : undefined,
    prdPath: rawPrdPath,
  };
}

export function parseFormConfig(filePath: string, content: string): ParsedFormConfig {
  const lower = filePath.toLowerCase();
  const isMd =
    lower.endsWith(".md") ||
    lower.endsWith(".markdown") ||
    content.includes("dev-playbook-form:md");

  if (isMd) {
    return parseMarkdownForm(content, filePath);
  }
  return parseYamlForm(content, filePath);
}
