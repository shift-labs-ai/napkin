import * as fs from "node:fs";
import * as path from "node:path";
import { extractHeadings, type Heading } from "@shiftlabs/napkin-engine";
import { requireFile } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

export function getOutline(vault: VaultInfo, fileRef: string): Heading[] {
  const resolved = requireFile(vault, fileRef);

  const content = fs.readFileSync(path.join(vault.root, resolved), "utf-8");
  return extractHeadings(content);
}
