import * as fs from "node:fs";
import * as path from "node:path";
import { extractTags, parseFrontmatter } from "@shiftlabs/napkin-engine";
import { selectNotes } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

export interface TagData {
  tagCounts: Map<string, number>;
  tagFiles: Map<string, string[]>;
}

export interface TagInfo {
  tag: string;
  count: number;
  files: string[];
}

export function collectTags(vault: VaultInfo, fileFilter?: string): TagData {
  const tagCounts = new Map<string, number>();
  const tagFiles = new Map<string, string[]>();

  const files = selectNotes(vault, fileFilter);

  for (const file of files) {
    const content = fs.readFileSync(path.join(vault.root, file), "utf-8");
    const { properties } = parseFrontmatter(content);
    const inlineTags = extractTags(content);

    const allTags = new Set(inlineTags);
    if (Array.isArray(properties.tags)) {
      for (const t of properties.tags) allTags.add(String(t));
    }

    for (const tag of allTags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      if (!tagFiles.has(tag)) tagFiles.set(tag, []);
      tagFiles.get(tag)?.push(file);
    }
  }

  return { tagCounts, tagFiles };
}

export function getTagInfo(vault: VaultInfo, tagName: string): TagInfo {
  const { tagCounts, tagFiles } = collectTags(vault);
  return {
    tag: tagName,
    count: tagCounts.get(tagName) || 0,
    files: tagFiles.get(tagName) || [],
  };
}
