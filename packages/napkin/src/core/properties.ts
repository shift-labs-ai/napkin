import * as fs from "node:fs";
import * as path from "node:path";
import { parseFrontmatter } from "@shiftlabs/napkin-engine";
import { requireFile, selectNotes } from "../utils/files.js";
import {
  removeProperty as removeProp,
  setProperty as setProp,
} from "../utils/frontmatter.js";
import type { VaultInfo } from "../utils/vault.js";

export function collectProperties(
  vault: VaultInfo,
  fileFilter?: string,
): Map<string, number> {
  const propCounts = new Map<string, number>();

  const files = selectNotes(vault, fileFilter);

  for (const file of files) {
    const content = fs.readFileSync(path.join(vault.root, file), "utf-8");
    const { properties } = parseFrontmatter(content);
    for (const key of Object.keys(properties)) {
      propCounts.set(key, (propCounts.get(key) || 0) + 1);
    }
  }

  return propCounts;
}

export function setProperty(
  vault: VaultInfo,
  fileRef: string,
  name: string,
  value: string,
): { path: string; property: string; value: unknown } {
  const resolved = requireFile(vault, fileRef);

  const fullPath = path.join(vault.root, resolved);
  const content = fs.readFileSync(fullPath, "utf-8");

  let parsedValue: unknown = value;
  if (value === "true") parsedValue = true;
  else if (value === "false") parsedValue = false;
  else if (!Number.isNaN(Number(value)) && value.trim() !== "")
    parsedValue = Number(value);

  const updated = setProp(content, name, parsedValue);
  fs.writeFileSync(fullPath, updated);

  return { path: resolved, property: name, value: parsedValue };
}

export function removeProperty(
  vault: VaultInfo,
  fileRef: string,
  name: string,
): { path: string; removed: string } {
  const resolved = requireFile(vault, fileRef);

  const fullPath = path.join(vault.root, resolved);
  const content = fs.readFileSync(fullPath, "utf-8");
  const updated = removeProp(content, name);
  fs.writeFileSync(fullPath, updated);

  return { path: resolved, removed: name };
}

export function readProperty(
  vault: VaultInfo,
  fileRef: string,
  name: string,
): { property: string; value: unknown } {
  const resolved = requireFile(vault, fileRef);

  const fullPath = path.join(vault.root, resolved);
  const content = fs.readFileSync(fullPath, "utf-8");
  const { properties: props } = parseFrontmatter(content);

  return { property: name, value: props[name] ?? null };
}
