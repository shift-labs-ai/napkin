import * as fs from "node:fs";
import * as path from "node:path";
import { TEMPLATES, type VaultTemplate } from "../templates/index.js";
import { CONTEXT_FILE } from "../utils/file-source.js";
import { ensureNapkinDir } from "../utils/vault.js";
import { NAPKIN_DIR } from "../utils/vault-internals.js";

export interface TemplateInfo {
  name: string;
  description: string;
  dirs: string[];
}

/** The registered vault template `name`, or an error listing them all. */
function vaultTemplate(name: string): VaultTemplate {
  const template = TEMPLATES[name];
  if (template) return template;
  throw new Error(
    `Unknown template: ${name}. Available: ${Object.keys(TEMPLATES).join(", ")}`,
  );
}

function scaffoldTemplate(
  targetDir: string,
  template: VaultTemplate,
): string[] {
  const created: string[] = [];

  for (const dir of template.dirs) {
    const dirPath = path.join(targetDir, dir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      created.push(`${dir}/`);
    }
  }

  for (const [filePath, content] of Object.entries(template.files)) {
    const fullPath = path.join(targetDir, filePath);
    if (!fs.existsSync(fullPath)) {
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content);
      created.push(filePath);
    }
  }

  const napkinPath = path.join(targetDir, CONTEXT_FILE);
  if (!fs.existsSync(napkinPath)) {
    fs.writeFileSync(napkinPath, template.napkinMd);
    created.push(CONTEXT_FILE);
  }

  return created;
}

export interface ScaffoldResult {
  /** The vault root. */
  path: string;
  /** Whether .napkin/ was new, i.e. the root was not a vault before. */
  created: boolean;
  template: string;
  files: string[];
}

/**
 * Initialize the vault rooted at `targetPath`: .napkin/ with its config,
 * plus the named template's folders and files. An unknown template throws
 * before anything is written.
 */
export function scaffoldVault(
  targetPath: string,
  template?: string,
): ScaffoldResult {
  const scaffold = template ? vaultTemplate(template) : undefined;
  const root = path.resolve(targetPath);
  const created = ensureNapkinDir(root);
  const files = scaffold ? scaffoldTemplate(root, scaffold) : [];
  return { path: root, created, template: template || "", files };
}

export interface AddTemplateResult {
  template: string;
  files: string[];
}

export function addTemplate(
  targetPath: string,
  template: string,
): AddTemplateResult {
  const root = path.resolve(targetPath);
  if (!fs.existsSync(path.join(root, NAPKIN_DIR))) {
    throw new Error("Vault not initialized. Run scaffold first.");
  }

  const files = scaffoldTemplate(root, vaultTemplate(template));
  return { template, files };
}

export function getInitTemplates(): TemplateInfo[] {
  return Object.values(TEMPLATES).map((t) => ({
    name: t.name,
    description: t.description,
    dirs: t.dirs,
  }));
}
