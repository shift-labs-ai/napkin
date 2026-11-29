import * as fs from "node:fs";
import * as path from "node:path";
import { parseFrontmatter } from "@shiftlabs/napkin-engine";
import { requireFile } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

export interface WordCount {
  words: number;
  characters: number;
}

export function getWordCount(vault: VaultInfo, fileRef: string): WordCount {
  const resolved = requireFile(vault, fileRef);

  const content = fs.readFileSync(path.join(vault.root, resolved), "utf-8");
  const { body } = parseFrontmatter(content);
  const text = body.trim();
  const words = text ? text.split(/\s+/).length : 0;
  const characters = text.length;

  return { words, characters };
}
