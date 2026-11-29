import * as fs from "node:fs";
import * as path from "node:path";
import { parseFrontmatter } from "@shiftlabs/napkin-engine";
import { selectNotes } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

export interface AliasEntry {
  alias: string;
  file: string;
}

export function collectAliases(
  vault: VaultInfo,
  fileFilter?: string,
): AliasEntry[] {
  const files = selectNotes(vault, fileFilter);

  const results: AliasEntry[] = [];
  for (const file of files) {
    const content = fs.readFileSync(path.join(vault.root, file), "utf-8");
    const { properties } = parseFrontmatter(content);
    const aliases = properties.aliases;
    if (Array.isArray(aliases)) {
      for (const a of aliases) results.push({ alias: String(a), file });
    } else if (typeof aliases === "string" && aliases) {
      results.push({ alias: aliases, file });
    }
  }
  return results;
}
