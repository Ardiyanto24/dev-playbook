import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadCatalog } from "../core/catalog.js";
import { generateMarkdownForm, generateYamlForm } from "../core/form.js";
import { resolvePackageRoot } from "../core/paths.js";
import { generateSpecChecklist } from "../core/spec-checklist.js";
import { generateWebFormHtml } from "../core/web-form.js";

function main(): void {
  const root = resolvePackageRoot();
  const catalog = loadCatalog(root);

  const specChecklistPath = join(root, "SPEC_CHECKLIST.md");
  const mdPath = join(root, "PLAYBOOK_FORM.md");
  const yamlPath = join(root, "playbook.form.yaml");
  const docsDir = join(root, "docs");
  const htmlPath = join(docsDir, "index.html");

  mkdirSync(docsDir, { recursive: true });

  writeFileSync(specChecklistPath, generateSpecChecklist(catalog), "utf8");
  writeFileSync(mdPath, generateMarkdownForm(catalog), "utf8");
  writeFileSync(yamlPath, generateYamlForm(catalog), "utf8");
  writeFileSync(htmlPath, generateWebFormHtml(catalog), "utf8");

  console.log(
    `Generated forms & spec checklist from catalog v${catalog.version} (${catalog.modules.length} modules, ${catalog.presets.length} presets):`,
  );
  console.log(`  - SPEC_CHECKLIST.md`);
  console.log(`  - PLAYBOOK_FORM.md`);
  console.log(`  - playbook.form.yaml`);
  console.log(`  - docs/index.html`);
}

main();
