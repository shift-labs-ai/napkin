import * as fs from "node:fs";
import * as path from "node:path";
import { effectiveConfig } from "../utils/config.js";
import { listFiles, resolveFile } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

function getTemplateFolder(vault: VaultInfo): string {
  return effectiveConfig(vault).templates.folder;
}

export function listTemplates(v: VaultInfo): string[] {
  const folder = getTemplateFolder(v);
  return listFiles(v.contentPath, { folder, ext: "md" }).map((f) =>
    path.basename(f, ".md"),
  );
}

/**
 * A template's path: the templates folder first, then anywhere in the vault.
 * Throws, listing a few templates, when none matches.
 */
function resolveTemplate(v: VaultInfo, name: string): string {
  const folder = getTemplateFolder(v);
  const resolved =
    resolveFile(v.contentPath, `${folder}/${name}`) ||
    resolveFile(v.contentPath, name);
  if (resolved) return resolved;
  throw new Error(
    `Template not found: ${name}. Available: ${listTemplates(v).slice(0, 3).join(", ")}`,
  );
}

function resolveVariables(content: string, title?: string): string {
  const now = new Date();
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return content
    .replace(/\{\{date\}\}/g, dateStr)
    .replace(/\{\{time\}\}/g, timeStr)
    .replace(/\{\{title\}\}/g, title || "Untitled");
}

export function readTemplate(
  v: VaultInfo,
  name: string,
  opts?: { resolve?: boolean; title?: string },
): { template: string; content: string } {
  const resolved = resolveTemplate(v, name);
  let content = fs.readFileSync(path.join(v.contentPath, resolved), "utf-8");

  if (opts?.resolve) {
    content = resolveVariables(content, opts.title);
  }

  return { template: name, content };
}

export function insertTemplate(
  v: VaultInfo,
  templateName: string,
  fileRef: string,
): { file: string; template: string; inserted: boolean } {
  const templateResolved = resolveTemplate(v, templateName);

  const targetResolved = resolveFile(v.contentPath, fileRef);
  if (!targetResolved) {
    throw new Error(`File not found: ${fileRef}`);
  }

  const title = path.basename(targetResolved, ".md");
  let templateContent = fs.readFileSync(
    path.join(v.contentPath, templateResolved),
    "utf-8",
  );
  templateContent = resolveVariables(templateContent, title);

  const targetPath = path.join(v.contentPath, targetResolved);
  const existing = fs.readFileSync(targetPath, "utf-8");
  fs.writeFileSync(targetPath, existing + templateContent);

  return { file: targetResolved, template: templateName, inserted: true };
}
