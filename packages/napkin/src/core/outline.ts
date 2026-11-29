import * as fs from "node:fs";
import * as path from "node:path";
import { extractHeadings, type Heading } from "@shiftlabs/napkin-sdk";
import { resolveFile } from "../utils/files.js";

export type { Heading };

export function getOutline(vaultPath: string, fileRef: string): Heading[] {
  const resolved = resolveFile(vaultPath, fileRef);
  if (!resolved) {
    throw new Error(`File not found: ${fileRef}`);
  }

  const content = fs.readFileSync(path.join(vaultPath, resolved), "utf-8");
  return extractHeadings(content);
}
