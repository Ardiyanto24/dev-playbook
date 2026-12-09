import type { Catalog } from "./catalog.js";
import {
  CAPABILITY_LABELS,
  DOMAIN_META,
  DOMAIN_SECTION_ORDER,
  getGroupMeta,
  sortGroupNames,
} from "./groups.js";
import { DOMAINS, DOMAIN_GUIDE_FILES, type Domain, type ModuleDomain } from "./schema.js";

interface EmbeddedModule {
  id: string;
  domain: ModuleDomain;
  group: string;
  title: string;
  description: string;
  order: number;
  provides: string[];
  requires: string[];
  conflicts: string[];
  auto_include: string[];
}

interface EmbeddedGroup {
  key: string;
  domain: ModuleDomain;
  group: string;
  title: string;
  description: string;
  multiple: boolean;
  modules: EmbeddedModule[];
}

interface EmbeddedSection {
  index: string;
  domain: ModuleDomain;
  label: string;
  hint: string;
  description: string;
  guideFile: string | null;
  groups: EmbeddedGroup[];
}

interface EmbeddedCatalogPayload {
  version: string;
  repoUrl: string;
  cliPrefix: string;
  domains: readonly Domain[];
  domainGuideFiles: Record<Domain, string>;
  domainMeta: typeof DOMAIN_META;
  capabilityLabels: typeof CAPABILITY_LABELS;
  presets: Array<{
    id: string;
    title: string;
    description: string;
    domains: Domain[];
    modules: string[];
  }>;
  sections: EmbeddedSection[];
  allModules: EmbeddedModule[];
}

function buildCatalogPayload(catalog: Catalog): EmbeddedCatalogPayload {
  const sections: EmbeddedSection[] = [];
  let sectionIdx = 1;

  for (const domain of DOMAIN_SECTION_ORDER) {
    const domainMeta = DOMAIN_META[domain];
    const groupNames = sortGroupNames(domain, catalog.getGroupsForDomain(domain));
    const groups: EmbeddedGroup[] = [];

    for (const group of groupNames) {
      const groupMeta = getGroupMeta(domain, group);
      const mods = catalog
        .getModulesByDomain(domain)
        .filter((m) => m.frontmatter.group === group)
        .map((m) => ({
          id: m.frontmatter.id,
          domain: m.frontmatter.domain,
          group: m.frontmatter.group,
          title: m.frontmatter.title,
          description: m.frontmatter.description,
          order: m.frontmatter.order,
          provides: [...m.frontmatter.provides],
          requires: [...m.frontmatter.requires],
          conflicts: [...m.frontmatter.conflicts],
          auto_include: [...m.frontmatter.auto_include],
        }));

      if (mods.length === 0) continue;

      groups.push({
        key: `${domain}/${group}`,
        domain,
        group,
        title: groupMeta.title,
        description: groupMeta.description,
        multiple: groupMeta.multiple,
        modules: mods,
      });
    }

    if (groups.length === 0) continue;

    sections.push({
      index: String(sectionIdx).padStart(2, "0"),
      domain,
      label: domainMeta.label,
      hint: domainMeta.hint,
      description: domainMeta.description,
      guideFile: domainMeta.guideFile,
      groups,
    });
    sectionIdx += 1;
  }

  const allModules: EmbeddedModule[] = catalog.modules.map((m) => ({
    id: m.frontmatter.id,
    domain: m.frontmatter.domain,
    group: m.frontmatter.group,
    title: m.frontmatter.title,
    description: m.frontmatter.description,
    order: m.frontmatter.order,
    provides: [...m.frontmatter.provides],
    requires: [...m.frontmatter.requires],
    conflicts: [...m.frontmatter.conflicts],
    auto_include: [...m.frontmatter.auto_include],
  }));

  return {
    version: catalog.version,
    repoUrl: "https://github.com/Ardiyanto24/dev-playbook",
    cliPrefix: "pnpm dlx github:Ardiyanto24/dev-playbook",
    domains: DOMAINS,
    domainGuideFiles: { ...DOMAIN_GUIDE_FILES },
    domainMeta: DOMAIN_META,
    capabilityLabels: CAPABILITY_LABELS,
    presets: catalog.presets.map((p) => ({
      id: p.config.id,
      title: p.config.title,
      description: p.config.description,
      domains: [...p.config.domains],
      modules: [...p.config.modules],
    })),
    sections,
    allModules,
  };
}

function safeJsonForScriptTag(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function generateWebFormHtml(catalog: Catalog): string {
  const payload = buildCatalogPayload(catalog);
  const embeddedJson = safeJsonForScriptTag(payload);
  const moduleCount = catalog.modules.length;
  const presetCount = catalog.presets.length;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>dev-playbook | Formulir Pemilihan Standar Proyek</title>
  <meta name="description" content="Formulir interaktif dan bahan diskusi arsitektur untuk memilih kombinasi aturan dev-playbook lintas Frontend, Backend, Database, Git, dan Ops.">
  <style>
    :root {
      color-scheme: light;
      --paper: #FAF8F4;
      --surface: #FFFFFF;
      --tint: #F2EFE9;
      --ink: #171614;
      --muted: #57534E;
      --border: #847D73;
      --rule: #DFD9CE;
      --accent: #A63A17;
      --accent-hover: #8C3012;
      --accent-ink: #FFFFFF;
      --accent-soft: #FBF0EC;
      --ok-bg: #EDF7F0;
      --ok-ink: #166534;
      --err-bg: #FDF2F0;
      --err-ink: #991B1B;
      --warn-bg: #FEF7E6;
      --warn-ink: #854D0E;
      --font-serif: "Iowan Old Style", "Palatino Linotype", "Book Antiqua", Georgia, serif;
      --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      --font-mono: ui-monospace, "Cascadia Code", "SFMono-Regular", Consolas, monospace;
      --radius-sm: 4px;
      --radius-md: 8px;
      --shadow-lift: 0 8px 24px rgba(23, 22, 20, 0.08);
    }

    [data-theme="dark"] {
      color-scheme: dark;
      --paper: #141413;
      --surface: #1E1D1B;
      --tint: #272522;
      --ink: #F4F1EA;
      --muted: #B5AFA6;
      --border: #787269;
      --rule: #35322D;
      --accent: #F07D54;
      --accent-hover: #F59673;
      --accent-ink: #141413;
      --accent-soft: #2D1D17;
      --ok-bg: #14261B;
      --ok-ink: #6EE7A0;
      --err-bg: #2B1615;
      --err-ink: #FCA5A5;
      --warn-bg: #2A2111;
      --warn-ink: #FCD34D;
      --shadow-lift: 0 10px 28px rgba(0, 0, 0, 0.45);
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      background: var(--paper);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 16px;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }

    /* Base interactive affordances (R-39) */
    a[href],
    button:not(:disabled),
    summary,
    select:not(:disabled),
    label[for],
    label:has(input:not(:disabled)),
    input[type="checkbox"]:not(:disabled),
    input[type="radio"]:not(:disabled) {
      cursor: pointer;
    }

    button:disabled,
    input:disabled,
    select:disabled,
    label:has(input:disabled) {
      cursor: not-allowed;
    }

    :focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .skip-link {
      position: absolute;
      left: -9999px;
      top: 0;
      background: var(--accent);
      color: var(--accent-ink);
      padding: 12px 16px;
      font-weight: 600;
      z-index: 100;
      text-decoration: none;
    }

    .skip-link:focus {
      left: 12px;
      top: 12px;
      border-radius: var(--radius-sm);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .container {
      width: 100%;
      max-width: 1260px;
      margin: 0 auto;
      padding: 0 24px;
    }

    /* Masthead */
    .masthead {
      border-bottom: 1px solid var(--rule);
      background: var(--paper);
    }

    .masthead-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-height: 64px;
      flex-wrap: wrap;
      padding: 10px 0;
    }

    .brand {
      display: flex;
      align-items: baseline;
      gap: 12px;
      flex-wrap: wrap;
    }

    .brand-mark {
      font-family: var(--font-serif);
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--ink);
      letter-spacing: -0.01em;
    }

    .brand-meta {
      font-size: 0.875rem;
      color: var(--muted);
    }

    .masthead-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .nav-link {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 0 12px;
      color: var(--ink);
      text-decoration: none;
      font-size: 0.925rem;
      font-weight: 500;
      border-radius: var(--radius-sm);
      border: 1px solid transparent;
    }

    .nav-link:hover {
      border-color: var(--rule);
      background: var(--tint);
    }

    .btn-ghost,
    .btn-secondary,
    .btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 44px;
      padding: 10px 16px;
      border-radius: var(--radius-sm);
      font-family: var(--font-sans);
      font-size: 0.925rem;
      font-weight: 600;
      line-height: 1.2;
      text-decoration: none;
      transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
    }

    .btn-ghost {
      background: transparent;
      color: var(--ink);
      border: 1px solid var(--border);
    }

    .btn-ghost:hover:not(:disabled) {
      background: var(--tint);
      border-color: var(--ink);
    }

    .btn-ghost:active:not(:disabled) {
      background: var(--rule);
    }

    .btn-secondary {
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--border);
    }

    .btn-secondary:hover:not(:disabled) {
      background: var(--tint);
      border-color: var(--ink);
    }

    .btn-secondary:active:not(:disabled) {
      background: var(--rule);
    }

    .btn-primary {
      background: var(--accent);
      color: var(--accent-ink);
      border: 1px solid var(--accent);
    }

    .btn-primary:hover:not(:disabled) {
      background: var(--accent-hover);
      border-color: var(--accent-hover);
    }

    .btn-primary:active:not(:disabled) {
      opacity: 0.92;
    }

    .btn-primary:disabled,
    .btn-secondary:disabled,
    .btn-ghost:disabled {
      opacity: 0.55;
    }

    /* Editorial Intro Band */
    .intro-band {
      padding: 36px 0 28px;
      border-bottom: 1px solid var(--rule);
    }

    .intro-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: 32px;
      align-items: start;
    }

    h1 {
      margin: 0 0 12px;
      font-family: var(--font-serif);
      font-size: clamp(1.75rem, 2.8vw, 2.5rem);
      line-height: 1.18;
      letter-spacing: -0.02em;
      color: var(--ink);
    }

    .intro-lead {
      margin: 0 0 18px;
      color: var(--muted);
      font-size: 1rem;
      max-width: 60ch;
    }

    .preset-strip-label {
      margin: 0 0 10px;
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--ink);
    }

    .preset-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .preset-btn {
      display: inline-flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      min-height: 44px;
      padding: 8px 12px;
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-family: var(--font-sans);
      font-size: 0.875rem;
      text-align: left;
      transition: background-color 120ms ease, border-color 120ms ease;
    }

    .preset-btn:hover {
      background: var(--tint);
      border-color: var(--ink);
    }

    .preset-btn[aria-pressed="true"] {
      background: var(--accent-soft);
      border-color: var(--accent);
      box-shadow: inset 3px 0 0 var(--accent);
    }

    .preset-btn-title {
      font-weight: 700;
      color: var(--ink);
    }

    .preset-btn-sub {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      color: var(--muted);
    }

    /* Project Settings Box */
    .settings-box {
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--radius-md);
      padding: 18px 20px;
    }

    .settings-box-title {
      margin: 0 0 14px;
      font-family: var(--font-serif);
      font-size: 1.05rem;
      color: var(--ink);
    }

    .field-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .field label {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--ink);
    }

    .text-input,
    .notes-textarea {
      width: 100%;
      min-height: 44px;
      padding: 9px 12px;
      background: var(--paper);
      color: var(--ink);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-family: var(--font-mono);
      font-size: 0.875rem;
    }

    .notes-textarea {
      font-family: var(--font-sans);
      min-height: 96px;
      resize: vertical;
      line-height: 1.5;
    }

    .settings-actions {
      margin-top: 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .settings-note {
      font-size: 0.82rem;
      color: var(--muted);
      margin: 0;
    }

    /* Domain Control Bar */
    .domain-bar {
      padding: 18px 0;
      border-bottom: 1px solid var(--rule);
      background: var(--tint);
    }

    .domain-bar-inner {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .domain-bar-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .domain-bar-title {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--ink);
    }

    .domain-toggles {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }

    .domain-toggle {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 8px 14px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--ink);
    }

    .domain-toggle:has(input:checked) {
      border-color: var(--accent);
      background: var(--accent-soft);
    }

    .domain-toggle input {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      margin: 0;
    }

    .domain-toggle-file {
      font-family: var(--font-mono);
      font-size: 0.78rem;
      font-weight: 500;
      color: var(--muted);
    }

    .section-jumps {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .jump-link {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      padding: 8px 10px;
      color: var(--accent);
      text-decoration: underline;
      text-underline-offset: 3px;
      font-size: 0.875rem;
      font-weight: 600;
    }

    .jump-link:hover {
      background: var(--surface);
      border-radius: var(--radius-sm);
    }

    /* Main Workspace Grid */
    .workspace {
      padding: 28px 0 88px;
      display: grid;
      grid-template-columns: minmax(0, 1.65fr) minmax(320px, 0.95fr);
      gap: 32px;
      align-items: start;
    }

    /* Search & Filter Toolbar */
    .filter-bar {
      display: flex;
      align-items: flex-end;
      gap: 14px;
      flex-wrap: wrap;
      margin-bottom: 24px;
      padding-bottom: 18px;
      border-bottom: 1px solid var(--rule);
    }

    .search-field {
      flex: 1 1 260px;
      min-width: 0;
    }

    .search-input {
      width: 100%;
      min-height: 44px;
      padding: 9px 12px;
      background: var(--surface);
      color: var(--ink);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      font-family: var(--font-sans);
      font-size: 0.95rem;
    }

    .compat-filter-label {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 12px;
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      background: var(--surface);
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--ink);
    }

    .compat-filter-label input {
      width: 18px;
      height: 18px;
      accent-color: var(--accent);
      margin: 0;
    }

    .filter-count {
      font-size: 0.85rem;
      color: var(--muted);
      margin: 0;
      width: 100%;
    }

    /* Domain Sections */
    .spec-section {
      margin-bottom: 36px;
      padding-top: 8px;
    }

    .spec-section-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding-bottom: 10px;
      border-bottom: 2px solid var(--ink);
      margin-bottom: 14px;
    }

    .spec-section-title {
      margin: 0;
      font-family: var(--font-serif);
      font-size: clamp(1.3rem, 2vw, 1.55rem);
      color: var(--ink);
      display: flex;
      align-items: baseline;
      gap: 10px;
    }

    .spec-index {
      font-family: var(--font-mono);
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--accent);
    }

    .spec-core-note {
      font-size: 0.85rem;
      color: var(--muted);
      margin: 0 0 18px;
    }

    .group-block {
      margin-bottom: 24px;
    }

    .group-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }

    .group-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: var(--ink);
    }

    .group-controls {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .group-mode {
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--muted);
    }

    .group-clear {
      display: inline-flex;
      align-items: center;
      background: transparent;
      border: 1px solid transparent;
      color: var(--accent);
      font-size: 0.82rem;
      font-weight: 600;
      padding: 8px 10px;
      min-height: 44px;
      border-radius: var(--radius-sm);
      text-decoration: underline;
      text-underline-offset: 2px;
    }

    .group-clear:hover {
      background: var(--tint);
      border-color: var(--rule);
    }

    .group-desc {
      margin: 0 0 12px;
      font-size: 0.875rem;
      color: var(--muted);
    }

    .option-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }

    .option-card {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 11px;
      padding: 12px 14px;
      min-height: 44px;
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--radius-sm);
      transition: border-color 120ms ease, background-color 120ms ease;
      min-width: 0;
    }

    .option-card:hover:not(.is-disabled) {
      border-color: var(--border);
      background: var(--tint);
    }

    .option-card.is-selected {
      border-color: var(--accent);
      background: var(--accent-soft);
      box-shadow: inset 3px 0 0 var(--accent);
    }

    .option-card.is-auto {
      border-color: var(--ok-ink);
      background: var(--ok-bg);
    }

    .option-card.is-disabled {
      opacity: 0.62;
      background: var(--tint);
      border-style: dashed;
    }

    .option-card input {
      flex: 0 0 auto;
      width: 19px;
      height: 19px;
      margin: 2px 0 0;
      accent-color: var(--accent);
    }

    .option-body {
      min-width: 0;
      flex: 1 1 auto;
    }

    .option-title {
      display: block;
      font-size: 0.94rem;
      font-weight: 700;
      color: var(--ink);
      line-height: 1.3;
    }

    .option-id {
      display: block;
      margin-top: 2px;
      font-family: var(--font-mono);
      font-size: 0.76rem;
      color: var(--muted);
      word-break: break-word;
    }

    .option-desc {
      display: block;
      margin-top: 5px;
      font-size: 0.84rem;
      color: var(--muted);
      line-height: 1.45;
    }

    .option-note {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 7px;
      border-radius: var(--radius-sm);
      font-size: 0.76rem;
      font-weight: 600;
      line-height: 1.35;
    }

    .option-note-req {
      background: var(--warn-bg);
      color: var(--warn-ink);
    }

    .option-note-auto {
      background: var(--ok-bg);
      color: var(--ok-ink);
    }

    .option-note-err {
      background: var(--err-bg);
      color: var(--err-ink);
    }

    /* Team Notes Section */
    .notes-section {
      margin-top: 28px;
      padding: 20px;
      background: var(--surface);
      border: 1px solid var(--rule);
      border-radius: var(--radius-md);
    }

    .notes-section h2 {
      margin: 0 0 6px;
      font-family: var(--font-serif);
      font-size: 1.15rem;
    }

    .notes-section p {
      margin: 0 0 12px;
      font-size: 0.875rem;
      color: var(--muted);
    }

    /* Empty State (R-27) */
    .empty-state {
      padding: 28px 24px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      margin-bottom: 24px;
    }

    .empty-state h2 {
      margin: 0 0 8px;
      font-family: var(--font-serif);
      font-size: 1.2rem;
    }

    .empty-state p {
      margin: 0 0 16px;
      color: var(--muted);
    }

    /* Right Sticky Ledger Panel */
    .ledger {
      position: sticky;
      top: 20px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 20px;
      box-shadow: var(--shadow-lift);
    }

    .ledger-title {
      margin: 0 0 4px;
      font-family: var(--font-serif);
      font-size: 1.25rem;
      color: var(--ink);
    }

    .ledger-sub {
      margin: 0 0 16px;
      font-size: 0.85rem;
      color: var(--muted);
    }

    .status-box {
      padding: 12px 14px;
      border-radius: var(--radius-sm);
      margin-bottom: 16px;
      font-size: 0.875rem;
    }

    .status-ok {
      background: var(--ok-bg);
      color: var(--ok-ink);
      border: 1px solid var(--ok-ink);
    }

    .status-err {
      background: var(--err-bg);
      color: var(--err-ink);
      border: 1px solid var(--err-ink);
    }

    .status-warn {
      background: var(--warn-bg);
      color: var(--warn-ink);
      border: 1px solid var(--warn-ink);
    }

    .status-box strong {
      display: block;
      margin-bottom: 4px;
    }

    .status-list {
      margin: 6px 0 0;
      padding-left: 18px;
    }

    .status-list li {
      margin-bottom: 4px;
    }

    .counts-row {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 16px;
    }

    .count-cell {
      padding: 10px;
      background: var(--tint);
      border-radius: var(--radius-sm);
      border: 1px solid var(--rule);
    }

    .count-num {
      display: block;
      font-family: var(--font-mono);
      font-size: 1.15rem;
      font-weight: 700;
      color: var(--ink);
    }

    .count-label {
      display: block;
      font-size: 0.76rem;
      color: var(--muted);
    }

    .ledger-block {
      margin-bottom: 16px;
      padding-top: 12px;
      border-top: 1px solid var(--rule);
    }

    .ledger-block h3 {
      margin: 0 0 8px;
      font-size: 0.86rem;
      font-weight: 700;
      color: var(--ink);
    }

    .file-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .file-list li {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      color: var(--ink);
      word-break: break-word;
    }

    .file-tag {
      font-family: var(--font-sans);
      font-size: 0.74rem;
      color: var(--muted);
      margin-left: 6px;
    }

    .cli-preview {
      margin: 0 0 10px;
      padding: 10px 12px;
      background: var(--paper);
      border: 1px solid var(--rule);
      border-radius: var(--radius-sm);
      font-family: var(--font-mono);
      font-size: 0.78rem;
      line-height: 1.45;
      color: var(--ink);
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 132px;
    }

    .export-stack {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .export-stack button {
      width: 100%;
    }

    .feedback-line {
      min-height: 22px;
      margin: 8px 0 0;
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--ok-ink);
    }

    details.selected-details summary {
      display: flex;
      align-items: center;
      min-height: 44px;
      font-size: 0.86rem;
      font-weight: 700;
      color: var(--ink);
      padding: 8px 0;
    }

    .selected-chip-list {
      margin: 8px 0 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-height: 180px;
      overflow-y: auto;
    }

    .selected-chip-list li {
      font-family: var(--font-mono);
      font-size: 0.76rem;
      color: var(--muted);
      word-break: break-word;
    }

    /* Mobile Bottom Summary Bar */
    .mobile-bar {
      display: none;
    }

    /* Footer */
    .site-footer {
      border-top: 1px solid var(--rule);
      padding: 20px 0 28px;
      font-size: 0.85rem;
      color: var(--muted);
    }

    .footer-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .footer-inner a {
      color: var(--accent);
      font-weight: 600;
      text-underline-offset: 2px;
    }

    /* Tablet Breakpoint (2nd layout state) */
    @media (max-width: 1079px) {
      .intro-grid {
        grid-template-columns: 1fr;
        gap: 20px;
      }

      .workspace {
        grid-template-columns: 1fr;
        padding-bottom: 104px;
      }

      .ledger {
        position: static;
      }

      .desktop-only-link {
        display: none;
      }

      .mobile-bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
        background: var(--surface);
        border-top: 1px solid var(--border);
        box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.1);
        z-index: 50;
      }

      .mobile-bar-text {
        font-size: 0.86rem;
        font-weight: 600;
        color: var(--ink);
      }

      .site-footer {
        padding-bottom: calc(84px + env(safe-area-inset-bottom, 0px));
      }
    }

    /* Phone Breakpoint (3rd layout state) */
    @media (max-width: 639px) {
      .container {
        padding: 0 16px;
      }

      .intro-band {
        padding: 22px 0 20px;
      }

      .field-grid,
      .option-grid {
        grid-template-columns: 1fr;
      }

      .counts-row {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }

      .preset-btn {
        width: 100%;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      html {
        scroll-behavior: auto;
      }
      *, *::before, *::after {
        transition: none !important;
      }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#form-main">Lompat ke formulir pemilihan</a>

  <header class="masthead">
    <div class="container masthead-inner">
      <div class="brand">
        <span class="brand-mark">dev-playbook</span>
        <span class="brand-meta">Katalog v${catalog.version} · ${moduleCount} modul · ${presetCount} preset</span>
      </div>
      <div class="masthead-actions">
        <a class="nav-link" href="https://github.com/Ardiyanto24/dev-playbook" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a class="nav-link desktop-only-link" href="#summary-panel">Ringkasan &amp; Unduh</a>
        <button id="theme-toggle" type="button" class="btn-ghost" aria-pressed="false">Mode Gelap</button>
      </div>
    </div>
  </header>

  <section class="intro-band" aria-labelledby="page-title">
    <div class="container intro-grid">
      <div>
        <h1 id="page-title">Formulir Kombinasi Standar Proyek</h1>
        <p class="intro-lead">
          Pilih kombinasi arsitektur, stack, dan alur kerja untuk proyek baru. Gunakan hasil formulir ini sebagai bahan diskusi tim atau AI coding agent sebelum menjalankan kompilasi panduan.
        </p>
        <p class="preset-strip-label">Mulai cepat dari preset (lalu ubah seperlunya):</p>
        <div id="preset-row" class="preset-row" role="group" aria-label="Pilihan preset cepat"></div>
      </div>

      <div class="settings-box">
        <h2 class="settings-box-title">Pengaturan Proyek</h2>
        <div class="field-grid">
          <div class="field">
            <label for="input-outdir">Folder output guide</label>
            <input id="input-outdir" class="text-input" type="text" value="docs/guide" autocomplete="off">
          </div>
          <div class="field">
            <label for="input-prdpath">Path PRD / Spec</label>
            <input id="input-prdpath" class="text-input" type="text" value="docs/PRD.md" autocomplete="off">
          </div>
        </div>
        <div class="settings-actions">
          <p class="settings-note">Nilai ini masuk ke PLAYBOOK_FORM.md, YAML, dan AGENTS.md.</p>
          <button id="btn-reset" type="button" class="btn-ghost">Kosongkan Pilihan</button>
        </div>
      </div>
    </div>
  </section>

  <nav class="domain-bar" aria-label="Domain panduan aktif">
    <div class="container domain-bar-inner">
      <div class="domain-bar-top">
        <p class="domain-bar-title">Domain Aktif (tentukan file *_GUIDE.md yang akan dibuat):</p>
        <div id="section-jumps" class="section-jumps"></div>
      </div>
      <div id="domain-toggles" class="domain-toggles"></div>
    </div>
  </nav>

  <div class="container workspace">
    <main id="form-main">
      <div class="filter-bar">
        <div class="field search-field">
          <label for="module-search">Cari modul atau teknologi</label>
          <input id="module-search" class="search-input" type="search" placeholder="Contoh: echo, prisma, supabase, bff, caddy, docker">
        </div>
        <label class="compat-filter-label" for="toggle-compatible-only">
          <input id="toggle-compatible-only" type="checkbox">
          <span>Sembunyikan opsi yang tidak kompatibel</span>
        </label>
        <p id="filter-count" class="filter-count" aria-live="polite"></p>
      </div>

      <div id="form-sections"></div>

      <section class="notes-section" aria-labelledby="notes-heading">
        <h2 id="notes-heading">Catatan Diskusi Tim (Opsional)</h2>
        <p>Tuliskan alasan pemilihan stack atau pengecualian khusus. Catatan ini otomatis ikut masuk ke file PLAYBOOK_FORM.md yang Anda unduh.</p>
        <div class="field">
          <label for="team-notes">Ringkasan keputusan arsitektur</label>
          <textarea id="team-notes" class="notes-textarea" placeholder="Contoh: Pilih SQLite lokal untuk fase MVP agar deploy 1 VPS sederhana, lalu migrasi ke Postgres di fase berikutnya."></textarea>
        </div>
      </section>
    </main>

    <aside id="summary-panel" class="ledger" aria-labelledby="ledger-heading">
      <h2 id="ledger-heading" class="ledger-title">Ringkasan Kombinasi</h2>
      <p id="ledger-preset-label" class="ledger-sub">Konfigurasi custom</p>

      <div id="status-box" class="status-box status-ok" role="status" aria-live="polite"></div>

      <div class="counts-row" aria-label="Statistik modul aktif">
        <div class="count-cell">
          <span id="count-selected" class="count-num">0</span>
          <span class="count-label">Dipilih</span>
        </div>
        <div class="count-cell">
          <span id="count-auto" class="count-num">0</span>
          <span class="count-label">Otomatis</span>
        </div>
        <div class="count-cell">
          <span id="count-total" class="count-num">0</span>
          <span class="count-label">Total aktif</span>
        </div>
      </div>

      <div class="ledger-block">
        <h3>File yang Akan Dihasilkan</h3>
        <ul id="output-files" class="file-list"></ul>
      </div>

      <div class="ledger-block">
        <h3>Perintah CLI Langsung</h3>
        <pre id="cli-preview" class="cli-preview"></pre>
        <div class="export-stack">
          <button id="btn-download-md" type="button" class="btn-primary">Unduh PLAYBOOK_FORM.md</button>
          <button id="btn-download-yaml" type="button" class="btn-secondary">Unduh playbook.form.yaml</button>
          <button id="btn-copy-cli" type="button" class="btn-ghost">Salin Perintah CLI</button>
        </div>
        <p id="export-feedback" class="feedback-line" role="status" aria-live="polite"></p>
      </div>

      <div class="ledger-block">
        <details class="selected-details">
          <summary id="details-summary">Lihat daftar modul aktif</summary>
          <ul id="selected-module-list" class="selected-chip-list"></ul>
        </details>
      </div>
    </aside>
  </div>

  <div class="mobile-bar" role="region" aria-label="Ringkasan cepat">
    <span id="mobile-bar-text" class="mobile-bar-text">0 modul dipilih</span>
    <a class="btn-primary" href="#summary-panel">Lihat &amp; Unduh</a>
  </div>

  <footer class="site-footer">
    <div class="container footer-inner">
      <span>dev-playbook v${catalog.version} (${moduleCount} modul tervalidasi)</span>
      <span>
        Jalankan lokal atau lewat CLI:
        <a href="https://github.com/Ardiyanto24/dev-playbook#readme" target="_blank" rel="noopener noreferrer">Dokumentasi README</a>
      </span>
    </div>
  </footer>

  <script id="catalog-data" type="application/json">${embeddedJson}</script>
  <script>
    (function () {
      "use strict";

      const dataEl = document.getElementById("catalog-data");
      const CATALOG = JSON.parse(dataEl.textContent || "{}");
      const MODULE_MAP = new Map(CATALOG.allModules.map((m) => [m.id, m]));

      const state = {
        activeDomains: new Set(CATALOG.domains),
        selected: new Set(),
        presetId: null,
        outDir: "docs/guide",
        prdPath: "docs/PRD.md",
        search: "",
        compatibleOnly: false,
        notes: "",
      };

      // Theme management (works in both light & dark, safe on file://)
      const themeToggle = document.getElementById("theme-toggle");
      function applyTheme(theme) {
        const isDark = theme === "dark";
        document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
        themeToggle.setAttribute("aria-pressed", String(isDark));
        themeToggle.textContent = isDark ? "Mode Terang" : "Mode Gelap";
        try {
          window.localStorage.setItem("dev-playbook-theme", isDark ? "dark" : "light");
        } catch (_err) {
          // Ignore storage restrictions on private/file origins
        }
      }

      let initialTheme = "light";
      try {
        const saved = window.localStorage.getItem("dev-playbook-theme");
        if (saved === "dark" || saved === "light") {
          initialTheme = saved;
        } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
          initialTheme = "dark";
        }
      } catch (_err) {
        initialTheme = "light";
      }
      applyTheme(initialTheme);

      themeToggle.addEventListener("click", function () {
        const current = document.documentElement.getAttribute("data-theme");
        applyTheme(current === "dark" ? "light" : "dark");
      });

      function escapeHtml(str) {
        return String(str)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      }

      function normalizeOutDir(raw) {
        const cleaned = String(raw || "docs/guide")
          .trim()
          .replace(/\\\\/g, "/")
          .replace(/^\\.\\//, "")
          .replace(/\\/+$/, "");
        return cleaned || "docs/guide";
      }

      function formatReqLabel(ref) {
        return CATALOG.capabilityLabels[ref] || ref;
      }

      function shouldShowBridges(activeDomainsSet) {
        let count = 0;
        if (activeDomainsSet.has("frontend")) count += 1;
        if (activeDomainsSet.has("backend")) count += 1;
        if (activeDomainsSet.has("database")) count += 1;
        return count >= 2;
      }

      function resolveSelection(activeDomainsSet, selectedIds) {
        const activeDomains = CATALOG.domains.filter((d) => activeDomainsSet.has(d));
        const activeSet = new Set(activeDomains);
        const resolvedSet = new Set();
        const coreIds = [];
        const autoIncludedIds = [];
        const errors = [];

        for (const domain of activeDomains) {
          const coreId = domain + "/_core";
          if (MODULE_MAP.has(coreId)) {
            resolvedSet.add(coreId);
            coreIds.push(coreId);
          }
        }

        const cleanSelected = [];
        for (const id of selectedIds) {
          const mod = MODULE_MAP.get(id);
          if (!mod) continue;
          if (mod.domain !== "bridge" && !activeSet.has(mod.domain)) continue;
          if (mod.domain === "bridge" && !shouldShowBridges(activeSet)) continue;
          cleanSelected.push(id);
          resolvedSet.add(id);
        }

        const hasBridge = Array.from(resolvedSet).some((id) => {
          const mod = MODULE_MAP.get(id);
          return mod && mod.domain === "bridge";
        });
        if (hasBridge && MODULE_MAP.has("bridges/conventions/_core")) {
          if (!resolvedSet.has("bridges/conventions/_core")) {
            resolvedSet.add("bridges/conventions/_core");
            coreIds.push("bridges/conventions/_core");
          }
        }

        for (let pass = 0; pass < 5; pass += 1) {
          let added = false;
          for (const id of Array.from(resolvedSet)) {
            const mod = MODULE_MAP.get(id);
            if (!mod) continue;
            for (const targetId of mod.auto_include) {
              if (resolvedSet.has(targetId)) continue;
              const target = MODULE_MAP.get(targetId);
              if (!target) continue;
              if (target.domain !== "bridge" && !activeSet.has(target.domain)) continue;
              resolvedSet.add(targetId);
              autoIncludedIds.push(targetId);
              added = true;
            }
          }
          if (!added) break;
        }

        const resolvedMods = Array.from(resolvedSet)
          .map((id) => MODULE_MAP.get(id))
          .filter(Boolean);

        const provided = new Set();
        for (const mod of resolvedMods) {
          provided.add(mod.id);
          for (const cap of mod.provides) {
            provided.add(cap);
          }
        }

        const seenConflict = new Set();
        for (const mod of resolvedMods) {
          for (const conflictRef of mod.conflicts) {
            if (!provided.has(conflictRef)) continue;
            const offenders = resolvedMods.filter(
              (other) =>
                other.id !== mod.id &&
                (other.id === conflictRef || other.provides.includes(conflictRef)),
            );
            for (const offender of offenders) {
              const pairKey = [mod.id, offender.id].sort().join("::");
              if (seenConflict.has(pairKey)) continue;
              seenConflict.add(pairKey);
              errors.push(
                "Konflik: " + mod.title + " (" + mod.id + ") tidak dapat digabung dengan " + offender.title + " (" + offender.id + ").",
              );
            }
          }

          for (const reqRef of mod.requires) {
            if (!provided.has(reqRef)) {
              errors.push(
                "Syarat belum terpenuhi: " + mod.title + " membutuhkan " + formatReqLabel(reqRef) + ".",
              );
            }
          }
        }

        return {
          ok: errors.length === 0 && activeDomains.length > 0,
          activeDomains,
          selected: cleanSelected,
          coreIds,
          autoIncludedIds,
          resolvedIds: Array.from(resolvedSet).sort(),
          resolvedSet,
          provided,
          errors,
        };
      }

      function getCandidateBlockReason(candidate, group, currentResolution) {
        if (state.selected.has(candidate.id)) return null;

        // For single-select groups, ignore peer selections in the same group because selecting replaces them
        const peerIds = new Set(group.multiple ? [] : group.modules.map((m) => m.id));
        const effectiveMods = Array.from(currentResolution.resolvedSet)
          .filter((id) => !peerIds.has(id))
          .map((id) => MODULE_MAP.get(id))
          .filter(Boolean);

        const effectiveProvided = new Set();
        for (const mod of effectiveMods) {
          effectiveProvided.add(mod.id);
          for (const cap of mod.provides) {
            effectiveProvided.add(cap);
          }
        }

        const candidateProvides = new Set([candidate.id, ...candidate.provides]);

        for (const conflictRef of candidate.conflicts) {
          if (effectiveProvided.has(conflictRef)) {
            const blocker = effectiveMods.find(
              (m) => m.id === conflictRef || m.provides.includes(conflictRef),
            );
            return "Konflik dengan " + (blocker ? blocker.title : conflictRef);
          }
        }

        for (const existing of effectiveMods) {
          for (const conflictRef of existing.conflicts) {
            if (candidateProvides.has(conflictRef)) {
              return "Konflik dengan " + existing.title;
            }
          }
        }

        for (const reqRef of candidate.requires) {
          const reqMod = MODULE_MAP.get(reqRef);
          if (reqMod) {
            // If the required module belongs to a disabled domain, block clearly
            if (reqMod.domain !== "bridge" && !state.activeDomains.has(reqMod.domain)) {
              return "Butuh domain " + reqMod.domain + " aktif (" + reqMod.title + ")";
            }
            // If user already chose a conflicting peer in that required module's group, show it
            const reqPeers = CATALOG.allModules.filter(
              (m) => m.domain === reqMod.domain && m.group === reqMod.group && m.id !== reqMod.id,
            );
            const chosenOther = reqPeers.find((p) => effectiveProvided.has(p.id));
            if (chosenOther) {
              return "Butuh " + reqMod.title + " (saat ini: " + chosenOther.title + ")";
            }
          } else {
            // Capability tag (e.g. lang:go, lang:node, db:postgres-like, fe:react, fe:bff-capable)
            const providers = CATALOG.allModules.filter((m) => m.provides.includes(reqRef));
            const providerGroups = new Set(providers.map((p) => p.domain + "/" + p.group));
            const hasChosenInProviderGroup = effectiveMods.some((m) =>
              providerGroups.has(m.domain + "/" + m.group),
            );
            if (hasChosenInProviderGroup && !effectiveProvided.has(reqRef)) {
              return "Khusus " + formatReqLabel(reqRef);
            }
            const providerDomains = new Set(providers.map((p) => p.domain));
            const anyDomainActive = Array.from(providerDomains).some(
              (d) => d === "bridge" || state.activeDomains.has(d),
            );
            if (providers.length > 0 && !anyDomainActive) {
              return "Khusus " + formatReqLabel(reqRef);
            }
          }
        }

        return null;
      }

      function buildMarkdownExport(resolution) {
        const outDir = normalizeOutDir(state.outDir);
        const prdPath = (state.prdPath || "docs/PRD.md").trim() || "docs/PRD.md";
        const activeSet = new Set(resolution.activeDomains);
        const selectedSet = new Set(resolution.selected);

        const lines = [
          "<!-- dev-playbook-form:md | catalog v" + CATALOG.version + " -->",
          "<!-- Dihasilkan melalui Web Form dev-playbook (" + CATALOG.allModules.length + " modul, " + CATALOG.presets.length + " preset). -->",
          "",
          "# Formulir Pemilihan Standar Proyek (\`dev-playbook\`)",
          "",
          "Gunakan dokumen ini sebagai **bahan diskusi arsitektur awal** bersama tim atau AI coding agent sebelum mengompilasi panduan proyek.",
          "",
          "## Cara Menggunakan Formulir Ini",
          "",
          "1. Periksa opsi bertanda \`- [x]\` di bawah dan ubah bila ada penyesuaian saat diskusi.",
          "2. Uji kompatibilitas dan pratinjau file yang akan dibuat:",
          "   \`\`\`bash",
          "   " + CATALOG.cliPrefix + " init --config PLAYBOOK_FORM.md --dry-run",
          "   \`\`\`",
          "3. Hasilkan panduan ke repositori proyek:",
          "   \`\`\`bash",
          "   " + CATALOG.cliPrefix + " init --config PLAYBOOK_FORM.md",
          "   \`\`\`",
          "",
          "---",
          "",
          "## Pengaturan Proyek",
          "",
          "- out_dir: \`" + outDir + "\`",
          "- prd_path: \`" + prdPath + "\`",
          "- preset: \`" + (state.presetId || "") + "\`",
          "",
          "---",
          "",
          "## Domain Aktif",
          "",
        ];

        for (const domain of CATALOG.domains) {
          const meta = CATALOG.domainMeta[domain];
          const mark = activeSet.has(domain) ? "x" : " ";
          lines.push("- [" + mark + "] \`" + domain + "\` **" + meta.label + "** (" + meta.hint + "): " + meta.description);
        }

        for (const section of CATALOG.sections) {
          lines.push("", "---", "", "## " + Number(section.index) + ". " + section.label, "");
          if (section.domain === "bridge") {
            lines.push("Pilih bagian ini jika proyek memakai minimal 2 domain inti (\`frontend\`, \`backend\`, \`database\`).");
          } else {
            lines.push("Modul wajib \`" + section.domain + "/_core\` otomatis ikut saat domain \`" + section.domain + "\` aktif. Output: \`" + section.guideFile + "\`.");
          }

          for (const group of section.groups) {
            const modeLabel = group.multiple ? "Pilih 0 atau lebih" : "Pilih 1";
            lines.push("", "### " + group.title + " (" + modeLabel + ")", "", group.description, "");
            for (const mod of group.modules) {
              const mark = selectedSet.has(mod.id) ? "x" : " ";
              const notes = [];
              if (mod.requires.length > 0) {
                notes.push("Syarat: " + mod.requires.map(formatReqLabel).join(", "));
              }
              if (mod.auto_include.length > 0) {
                notes.push("Otomatis tambah: " + mod.auto_include.map((id) => "\`" + id + "\`").join(", "));
              }
              const suffix = notes.length > 0 ? " *(" + notes.join(" | ") + ")*" : "";
              lines.push("- [" + mark + "] \`" + mod.id + "\` **" + mod.title + "**: " + mod.description + suffix);
            }
          }
        }

        lines.push("", "---", "", "## Catatan Diskusi Tim (Opsional)", "");
        if (state.notes.trim()) {
          lines.push(state.notes.trim());
        } else {
          lines.push("- Alasan pemilihan stack utama:");
          lines.push("- Pengecualian atau catatan khusus untuk \`AGENTS.md\`:");
        }
        lines.push("");
        return lines.join("\\n");
      }

      function buildYamlExport(resolution) {
        const outDir = normalizeOutDir(state.outDir);
        const prdPath = (state.prdPath || "docs/PRD.md").trim() || "docs/PRD.md";
        const activeSet = new Set(resolution.activeDomains);
        const selectedSet = new Set(resolution.selected);

        const lines = [
          "# dev-playbook-form:yaml | catalog v" + CATALOG.version,
          "# Preview: " + CATALOG.cliPrefix + " init --config playbook.form.yaml --dry-run",
          "# Compile: " + CATALOG.cliPrefix + " init --config playbook.form.yaml",
          "",
          "out_dir: " + outDir,
          "prd_path: " + prdPath,
          "preset: " + (state.presetId ? state.presetId : "null"),
          "",
          "domains:",
        ];

        for (const domain of CATALOG.domains) {
          const prefix = activeSet.has(domain) ? "  - " : "  # - ";
          lines.push(prefix + domain + " # " + CATALOG.domainMeta[domain].hint);
        }

        lines.push("", "modules:");
        for (const section of CATALOG.sections) {
          lines.push("", "  # === " + section.label + " ===");
          for (const group of section.groups) {
            lines.push("  # " + group.title + " (" + (group.multiple ? "multi-select" : "pilih 1") + ")");
            for (const mod of group.modules) {
              const prefix = selectedSet.has(mod.id) ? "  - " : "  # - ";
              lines.push(prefix + mod.id + " # " + mod.title);
            }
          }
        }
        lines.push("");
        return lines.join("\\n");
      }

      function buildCliCommand(resolution) {
        const outDir = normalizeOutDir(state.outDir);
        const prdPath = (state.prdPath || "docs/PRD.md").trim() || "docs/PRD.md";
        const extraFlags = [];
        if (outDir !== "docs/guide") extraFlags.push("--out " + outDir);
        if (prdPath !== "docs/PRD.md") extraFlags.push("--prd " + prdPath);

        if (state.presetId) {
          const preset = CATALOG.presets.find((p) => p.id === state.presetId);
          if (preset) {
            const sameDomains =
              preset.domains.length === resolution.activeDomains.length &&
              preset.domains.every((d) => resolution.activeDomains.includes(d));
            const sameMods =
              preset.modules.length === resolution.selected.length &&
              preset.modules.every((m) => resolution.selected.includes(m));
            if (sameDomains && sameMods) {
              return [CATALOG.cliPrefix, "init", "--preset", preset.id, ...extraFlags, "--yes"].join(" ");
            }
          }
        }

        if (resolution.activeDomains.length === 0) {
          return "# Pilih minimal satu domain terlebih dahulu";
        }

        const parts = [
          CATALOG.cliPrefix,
          "init",
          "--domains",
          resolution.activeDomains.join(","),
        ];
        if (resolution.selected.length > 0) {
          parts.push("--modules", resolution.selected.join(","));
        }
        parts.push(...extraFlags, "--yes");
        return parts.join(" ");
      }

      function triggerDownload(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }

      function setFeedback(message) {
        const el = document.getElementById("export-feedback");
        el.textContent = message;
      }

      function applyPreset(presetId) {
        const preset = CATALOG.presets.find((p) => p.id === presetId);
        if (!preset) return;
        state.presetId = preset.id;
        state.activeDomains = new Set(preset.domains);
        state.selected = new Set(preset.modules);
        setFeedback("Preset " + preset.id + " diterapkan. Anda tetap dapat menyesuaikan opsi di bawah.");
        render();
      }

      function renderPresets() {
        const row = document.getElementById("preset-row");
        row.innerHTML = "";
        for (const preset of CATALOG.presets) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "preset-btn";
          btn.setAttribute("aria-pressed", String(state.presetId === preset.id));
          btn.innerHTML =
            '<span class="preset-btn-title">' +
            escapeHtml(preset.title) +
            '</span><span class="preset-btn-sub">' +
            escapeHtml(preset.id) +
            "</span>";
          btn.addEventListener("click", () => applyPreset(preset.id));
          row.appendChild(btn);
        }
      }

      function renderDomainBar(resolution) {
        const togglesEl = document.getElementById("domain-toggles");
        togglesEl.innerHTML = "";
        for (const domain of CATALOG.domains) {
          const meta = CATALOG.domainMeta[domain];
          const label = document.createElement("label");
          label.className = "domain-toggle";

          const input = document.createElement("input");
          input.type = "checkbox";
          input.checked = state.activeDomains.has(domain);
          input.addEventListener("change", () => {
            if (input.checked) {
              state.activeDomains.add(domain);
            } else {
              state.activeDomains.delete(domain);
            }
            state.presetId = null;
            render();
          });

          const text = document.createElement("span");
          text.textContent = meta.label;

          const file = document.createElement("span");
          file.className = "domain-toggle-file";
          file.textContent = meta.guideFile || "";

          label.appendChild(input);
          label.appendChild(text);
          label.appendChild(file);
          togglesEl.appendChild(label);
        }

        const jumpsEl = document.getElementById("section-jumps");
        jumpsEl.innerHTML = "";
        const showBridges = shouldShowBridges(state.activeDomains);
        for (const section of CATALOG.sections) {
          const visible =
            section.domain === "bridge"
              ? showBridges
              : state.activeDomains.has(section.domain);
          if (!visible) continue;
          const a = document.createElement("a");
          a.className = "jump-link";
          a.href = "#section-" + section.domain;
          a.textContent = section.index + " " + section.label;
          jumpsEl.appendChild(a);
        }
      }

      function renderSections(resolution) {
        const container = document.getElementById("form-sections");
        container.innerHTML = "";

        if (state.activeDomains.size === 0) {
          const empty = document.createElement("div");
          empty.className = "empty-state";
          empty.innerHTML =
            "<h2>Belum ada domain yang aktif</h2>" +
            "<p>Pilih minimal satu domain di bilah atas untuk menampilkan opsi modul yang tersedia.</p>";
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn-primary";
          btn.textContent = "Aktifkan Semua Domain";
          btn.addEventListener("click", () => {
            state.activeDomains = new Set(CATALOG.domains);
            render();
          });
          empty.appendChild(btn);
          container.appendChild(empty);
          document.getElementById("filter-count").textContent = "0 opsi ditampilkan (tidak ada domain aktif).";
          return;
        }

        const query = state.search.trim().toLowerCase();
        const showBridges = shouldShowBridges(state.activeDomains);
        const autoSet = new Set(resolution.autoIncludedIds);
        let visibleOptions = 0;
        let totalInActiveDomains = 0;

        for (const section of CATALOG.sections) {
          const sectionActive =
            section.domain === "bridge"
              ? showBridges
              : state.activeDomains.has(section.domain);
          if (!sectionActive) continue;

          const sectionEl = document.createElement("section");
          sectionEl.className = "spec-section";
          sectionEl.id = "section-" + section.domain;

          let sectionMatchCount = 0;
          const groupsFrag = document.createDocumentFragment();

          for (const group of section.groups) {
            const matchingModules = [];

            for (const mod of group.modules) {
              totalInActiveDomains += 1;
              const blockReason = getCandidateBlockReason(mod, group, resolution);
              const matchesSearch =
                !query ||
                mod.id.toLowerCase().includes(query) ||
                mod.title.toLowerCase().includes(query) ||
                mod.description.toLowerCase().includes(query) ||
                group.title.toLowerCase().includes(query);

              if (!matchesSearch) continue;
              if (state.compatibleOnly && blockReason && !state.selected.has(mod.id)) continue;

              matchingModules.push({ mod, blockReason });
            }

            if (matchingModules.length === 0) continue;
            sectionMatchCount += matchingModules.length;
            visibleOptions += matchingModules.length;

            const groupEl = document.createElement("div");
            groupEl.className = "group-block";

            const head = document.createElement("div");
            head.className = "group-head";

            const title = document.createElement("h3");
            title.className = "group-title";
            title.textContent = group.title;

            const controls = document.createElement("div");
            controls.className = "group-controls";

            const mode = document.createElement("span");
            mode.className = "group-mode";
            mode.textContent = group.multiple ? "Multi-select" : "Pilih 1";
            controls.appendChild(mode);

            const hasGroupSelection = group.modules.some((m) => state.selected.has(m.id));
            if (hasGroupSelection) {
              const clearBtn = document.createElement("button");
              clearBtn.type = "button";
              clearBtn.className = "group-clear";
              clearBtn.textContent = "Kosongkan";
              clearBtn.addEventListener("click", () => {
                for (const m of group.modules) {
                  state.selected.delete(m.id);
                }
                state.presetId = null;
                render();
              });
              controls.appendChild(clearBtn);
            }

            head.appendChild(title);
            head.appendChild(controls);
            groupEl.appendChild(head);

            const desc = document.createElement("p");
            desc.className = "group-desc";
            desc.textContent = group.description;
            groupEl.appendChild(desc);

            const grid = document.createElement("div");
            grid.className = "option-grid";

            for (const item of matchingModules) {
              const mod = item.mod;
              const blockReason = item.blockReason;
              const isSelected = state.selected.has(mod.id);
              const isAuto = !isSelected && autoSet.has(mod.id);
              const isDisabled = Boolean(blockReason) && !isSelected;

              const card = document.createElement("label");
              card.className = "option-card";
              if (isSelected) card.classList.add("is-selected");
              if (isAuto) card.classList.add("is-auto");
              if (isDisabled) card.classList.add("is-disabled");

              const input = document.createElement("input");
              input.type = group.multiple ? "checkbox" : "radio";
              if (!group.multiple) {
                input.name = "group-" + group.key;
              }
              input.value = mod.id;
              input.checked = isSelected;
              input.disabled = isDisabled;

              input.addEventListener("change", () => {
                if (!group.multiple) {
                  for (const peer of group.modules) {
                    state.selected.delete(peer.id);
                  }
                  if (input.checked) {
                    state.selected.add(mod.id);
                  }
                } else {
                  if (input.checked) {
                    state.selected.add(mod.id);
                  } else {
                    state.selected.delete(mod.id);
                  }
                }
                state.presetId = null;
                render();
              });

              const body = document.createElement("span");
              body.className = "option-body";

              let notesHtml = "";
              if (isDisabled && blockReason) {
                notesHtml +=
                  '<span class="option-note option-note-err">Tidak kompatibel: ' +
                  escapeHtml(blockReason) +
                  "</span>";
              } else if (isAuto) {
                notesHtml +=
                  '<span class="option-note option-note-auto">Otomatis aktif dari pilihan lain</span>';
              } else {
                if (mod.requires.length > 0) {
                  notesHtml +=
                    '<span class="option-note option-note-req">Syarat: ' +
                    escapeHtml(mod.requires.map(formatReqLabel).join(", ")) +
                    "</span>";
                }
                if (mod.auto_include.length > 0) {
                  notesHtml +=
                    ' <span class="option-note option-note-auto">Auto: ' +
                    escapeHtml(mod.auto_include.join(", ")) +
                    "</span>";
                }
              }

              body.innerHTML =
                '<span class="option-title">' +
                escapeHtml(mod.title) +
                '</span><span class="option-id">' +
                escapeHtml(mod.id) +
                '</span><span class="option-desc">' +
                escapeHtml(mod.description) +
                "</span>" +
                notesHtml;

              card.appendChild(input);
              card.appendChild(body);
              grid.appendChild(card);
            }

            groupEl.appendChild(grid);
            groupsFrag.appendChild(groupEl);
          }

          if (sectionMatchCount === 0) continue;

          const head = document.createElement("div");
          head.className = "spec-section-head";
          head.innerHTML =
            '<h2 class="spec-section-title"><span class="spec-index">' +
            escapeHtml(section.index) +
            "</span><span>" +
            escapeHtml(section.label) +
            "</span></h2>";
          sectionEl.appendChild(head);

          const coreNote = document.createElement("p");
          coreNote.className = "spec-core-note";
          coreNote.textContent =
            section.domain === "bridge"
              ? "Aturan berpasangan antar-domain. Modul bridges/conventions/_core otomatis ikut saat minimal satu bridge dipilih."
              : "Modul " + section.domain + "/_core otomatis ikut saat domain ini aktif. Output: " + section.guideFile + ".";
          sectionEl.appendChild(coreNote);

          sectionEl.appendChild(groupsFrag);
          container.appendChild(sectionEl);
        }

        if (visibleOptions === 0) {
          const empty = document.createElement("div");
          empty.className = "empty-state";
          empty.innerHTML =
            "<h2>Tidak ada modul yang cocok</h2>" +
            '<p>Pencarian "' +
            escapeHtml(state.search) +
            '"' +
            (state.compatibleOnly ? " dengan filter kompatibilitas aktif" : "") +
            " tidak menemukan modul pada domain yang aktif.</p>";
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn-primary";
          btn.textContent = "Reset Pencarian & Filter";
          btn.addEventListener("click", () => {
            state.search = "";
            state.compatibleOnly = false;
            document.getElementById("module-search").value = "";
            document.getElementById("toggle-compatible-only").checked = false;
            render();
          });
          empty.appendChild(btn);
          container.appendChild(empty);
        }

        document.getElementById("filter-count").textContent =
          "Menampilkan " + visibleOptions + " dari " + totalInActiveDomains + " opsi modul pada domain aktif.";
      }

      function renderSummary(resolution) {
        const presetLabelEl = document.getElementById("ledger-preset-label");
        presetLabelEl.textContent = state.presetId
          ? "Berbasis preset: " + state.presetId
          : "Konfigurasi custom (" + resolution.activeDomains.length + " domain aktif)";

        const statusBox = document.getElementById("status-box");
        if (resolution.activeDomains.length === 0) {
          statusBox.className = "status-box status-warn";
          statusBox.innerHTML =
            "<strong>Belum ada domain dipilih</strong>Aktifkan minimal satu domain agar panduan dapat dikompilasi.";
        } else if (resolution.errors.length > 0) {
          statusBox.className = "status-box status-err";
          statusBox.innerHTML =
            "<strong>Perlu penyesuaian (" +
            resolution.errors.length +
            " masalah)</strong><ul class=\\"status-list\\">" +
            resolution.errors.map((e) => "<li>" + escapeHtml(e) + "</li>").join("") +
            "</ul>";
        } else if (resolution.selected.length === 0) {
          statusBox.className = "status-box status-warn";
          statusBox.innerHTML =
            "<strong>Baru modul inti (_core) yang aktif</strong>Pilih preset di atas atau centang modul sesuai stack proyek Anda.";
        } else {
          statusBox.className = "status-box status-ok";
          statusBox.innerHTML =
            "<strong>Kombinasi valid dan siap dikompilasi</strong>Seluruh syarat dan aturan kompatibilitas terpenuhi.";
        }

        document.getElementById("count-selected").textContent = String(resolution.selected.length);
        document.getElementById("count-auto").textContent = String(
          resolution.coreIds.length + resolution.autoIncludedIds.length,
        );
        document.getElementById("count-total").textContent = String(resolution.resolvedIds.length);

        const outDir = normalizeOutDir(state.outDir);
        const fileList = document.getElementById("output-files");
        fileList.innerHTML = "";
        for (const domain of resolution.activeDomains) {
          const li = document.createElement("li");
          li.innerHTML =
            escapeHtml(outDir + "/" + CATALOG.domainGuideFiles[domain]) +
            '<span class="file-tag">auto-generated</span>';
          fileList.appendChild(li);
        }
        if (resolution.activeDomains.length > 0) {
          const agentsLi = document.createElement("li");
          agentsLi.innerHTML = 'AGENTS.md<span class="file-tag">dibuat sekali</span>';
          fileList.appendChild(agentsLi);

          const manifestLi = document.createElement("li");
          manifestLi.innerHTML = '.guides.json<span class="file-tag">manifest</span>';
          fileList.appendChild(manifestLi);
        }

        const cliText = buildCliCommand(resolution);
        document.getElementById("cli-preview").textContent = cliText;

        const detailsSummary = document.getElementById("details-summary");
        detailsSummary.textContent = "Lihat daftar modul aktif (" + resolution.resolvedIds.length + ")";
        const chipList = document.getElementById("selected-module-list");
        chipList.innerHTML = "";
        for (const id of resolution.resolvedIds) {
          const li = document.createElement("li");
          const tag = resolution.coreIds.includes(id)
            ? " [core]"
            : resolution.autoIncludedIds.includes(id)
              ? " [auto]"
              : "";
          li.textContent = id + tag;
          chipList.appendChild(li);
        }

        const mobileBarText = document.getElementById("mobile-bar-text");
        mobileBarText.textContent =
          resolution.errors.length > 0
            ? resolution.errors.length + " konflik perlu dicek"
            : resolution.selected.length + " modul dipilih (" + resolution.activeDomains.length + " file)";

        const disableExport = resolution.activeDomains.length === 0;
        document.getElementById("btn-download-md").disabled = disableExport;
        document.getElementById("btn-download-yaml").disabled = disableExport;
        document.getElementById("btn-copy-cli").disabled = disableExport;
      }

      function render() {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        renderPresets();
        renderDomainBar(resolution);
        renderSections(resolution);
        renderSummary(resolution);
      }

      // Wire inputs & export actions
      document.getElementById("input-outdir").addEventListener("input", (e) => {
        state.outDir = e.target.value;
        renderSummary(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("input-prdpath").addEventListener("input", (e) => {
        state.prdPath = e.target.value;
        renderSummary(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("module-search").addEventListener("input", (e) => {
        state.search = e.target.value;
        renderSections(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("toggle-compatible-only").addEventListener("change", (e) => {
        state.compatibleOnly = e.target.checked;
        renderSections(resolveSelection(state.activeDomains, Array.from(state.selected)));
      });

      document.getElementById("team-notes").addEventListener("input", (e) => {
        state.notes = e.target.value;
      });

      document.getElementById("btn-reset").addEventListener("click", () => {
        state.presetId = null;
        state.activeDomains = new Set(CATALOG.domains);
        state.selected = new Set();
        state.notes = "";
        document.getElementById("team-notes").value = "";
        setFeedback("Pilihan modul dikosongkan.");
        render();
      });

      document.getElementById("btn-download-md").addEventListener("click", () => {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        triggerDownload("PLAYBOOK_FORM.md", buildMarkdownExport(resolution), "text/markdown;charset=utf-8");
        setFeedback("PLAYBOOK_FORM.md berhasil diunduh. Simpan di proyek lalu jalankan init --config PLAYBOOK_FORM.md.");
      });

      document.getElementById("btn-download-yaml").addEventListener("click", () => {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        triggerDownload("playbook.form.yaml", buildYamlExport(resolution), "application/yaml;charset=utf-8");
        setFeedback("playbook.form.yaml berhasil diunduh. Jalankan init --config playbook.form.yaml.");
      });

      document.getElementById("btn-copy-cli").addEventListener("click", async () => {
        const resolution = resolveSelection(state.activeDomains, Array.from(state.selected));
        const cmd = buildCliCommand(resolution);
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(cmd);
          } else {
            const ta = document.createElement("textarea");
            ta.value = cmd;
            ta.setAttribute("readonly", "");
            ta.style.position = "absolute";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
          }
          setFeedback("Perintah CLI berhasil disalin ke clipboard.");
        } catch (_err) {
          setFeedback("Salin manual dari kotak Perintah CLI di atas.");
        }
      });

      render();
    })();
  </script>
</body>
</html>
`;
}
