import * as fs from "node:fs";
import * as path from "node:path";
import { parseFrontmatter } from "@shiftlabs/napkin-engine";
import { notePath, requireFile } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";
import { readTemplate } from "./templates.js";

export interface ReadResult {
  path: string;
  content: string;
}

export interface CreateOptions {
  name?: string;
  path?: string;
  content?: string;
  template?: string;
  overwrite?: boolean;
}

export interface CreateResult {
  path: string;
  created: boolean;
}

export interface MoveResult {
  from: string;
  to: string;
}

export interface DeleteResult {
  path: string;
  deleted: boolean;
  permanent: boolean;
}

export function readFile(vault: VaultInfo, fileRef: string): ReadResult {
  const resolved = requireFile(vault, fileRef);
  const content = fs.readFileSync(path.join(vault.root, resolved), "utf-8");
  return { path: resolved, content };
}

export function createFile(v: VaultInfo, opts: CreateOptions): CreateResult {
  const requested = opts.path || opts.name || "Untitled";
  const targetPath = notePath(
    v,
    requested.endsWith(".md") ? requested : `${requested}.md`,
  );

  const fullPath = path.join(v.root, targetPath);

  if (fs.existsSync(fullPath) && !opts.overwrite) {
    throw new Error(
      `File already exists: ${targetPath}. Use --overwrite to replace.`,
    );
  }

  const content = opts.template
    ? readTemplate(v, opts.template).content
    : opts.content || "";

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content);

  return { path: targetPath, created: true };
}

export function appendFile(
  vault: VaultInfo,
  fileRef: string,
  content: string,
  inline?: boolean,
): string {
  const resolved = requireFile(vault, fileRef);

  const fullPath = path.join(vault.root, resolved);
  const existing = fs.readFileSync(fullPath, "utf-8");
  const separator = inline ? "" : "\n";
  fs.writeFileSync(fullPath, existing + separator + content);

  return resolved;
}

export function prependFile(
  vault: VaultInfo,
  fileRef: string,
  content: string,
  inline?: boolean,
): string {
  const resolved = requireFile(vault, fileRef);

  const fullPath = path.join(vault.root, resolved);
  const existing = fs.readFileSync(fullPath, "utf-8");
  const separator = inline ? "" : "\n";

  const { properties, body, raw } = parseFrontmatter(existing);
  if (Object.keys(properties).length > 0) {
    const frontmatter = `---\n${raw}\n---\n`;
    fs.writeFileSync(fullPath, frontmatter + content + separator + body);
  } else {
    fs.writeFileSync(fullPath, content + separator + existing);
  }

  return resolved;
}

export function moveFile(
  vault: VaultInfo,
  fileRef: string,
  destination: string,
): MoveResult {
  const resolved = requireFile(vault, fileRef);

  const destPath = notePath(
    vault,
    destination.endsWith(".md")
      ? destination
      : path.join(destination, path.basename(resolved)),
  );

  const srcFull = path.join(vault.root, resolved);
  const destFull = path.join(vault.root, destPath);
  fs.mkdirSync(path.dirname(destFull), { recursive: true });
  fs.renameSync(srcFull, destFull);

  return { from: resolved, to: destPath };
}

export function renameFile(
  vault: VaultInfo,
  fileRef: string,
  newName: string,
): MoveResult {
  const resolved = requireFile(vault, fileRef);

  const name = newName.endsWith(".md") ? newName : `${newName}.md`;
  const destPath = notePath(vault, path.join(path.dirname(resolved), name));
  const srcFull = path.join(vault.root, resolved);
  const destFull = path.join(vault.root, destPath);
  fs.renameSync(srcFull, destFull);

  return { from: resolved, to: destPath };
}

export function deleteFile(
  vault: VaultInfo,
  fileRef: string,
  permanent?: boolean,
): DeleteResult {
  const resolved = requireFile(vault, fileRef);

  const fullPath = path.join(vault.root, resolved);

  if (permanent) {
    fs.unlinkSync(fullPath);
  } else {
    const trashDir = path.join(vault.root, ".trash");
    fs.mkdirSync(trashDir, { recursive: true });
    const trashPath = path.join(trashDir, path.basename(resolved));
    fs.renameSync(fullPath, trashPath);
  }

  return { path: resolved, deleted: true, permanent: !!permanent };
}
