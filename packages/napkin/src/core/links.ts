import * as fs from "node:fs";
import * as path from "node:path";
import { extractLinks } from "@shiftlabs/napkin-engine";
import { buildLinkResolver, listFiles, requireFile } from "../utils/files.js";
import type { VaultInfo } from "../utils/vault.js";

export interface VaultLinks {
  outgoing: Map<string, string[]>;
  incoming: Map<string, string[]>;
  unresolved: Map<string, string[]>;
}

function append(map: Map<string, string[]>, key: string, value: string): void {
  if (!map.has(key)) map.set(key, []);
  map.get(key)?.push(value);
}

export function buildLinkIndex(vault: VaultInfo): VaultLinks {
  const files = listFiles(vault, { ext: "md" });
  // Batch resolution with loose (shallowest-match) semantics: an ambiguous
  // wikilink resolves like Obsidian instead of failing the whole index.
  const resolve = buildLinkResolver(files);
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  const unresolved = new Map<string, string[]>();

  for (const f of files) incoming.set(f, []);

  for (const file of files) {
    const content = fs.readFileSync(path.join(vault.root, file), "utf-8");
    const links = extractLinks(content);
    outgoing.set(file, links.outgoing);

    for (const target of links.wikilinks) {
      const resolved = resolve(target);
      if (resolved) append(incoming, resolved, file);
      else append(unresolved, target, file);
    }
  }

  return { outgoing, incoming, unresolved };
}

export function getBacklinks(vault: VaultInfo, fileRef: string): string[] {
  const resolved = requireFile(vault, fileRef);
  const { incoming } = buildLinkIndex(vault);
  return incoming.get(resolved) || [];
}

export function getOutgoingLinks(vault: VaultInfo, fileRef: string): string[] {
  const resolved = requireFile(vault, fileRef);
  const content = fs.readFileSync(path.join(vault.root, resolved), "utf-8");
  const { outgoing } = extractLinks(content);
  return outgoing;
}

export function getUnresolvedLinks(vault: VaultInfo): [string, string[]][] {
  const { unresolved } = buildLinkIndex(vault);
  return [...unresolved.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

export function getOrphans(vault: VaultInfo): string[] {
  const { incoming } = buildLinkIndex(vault);
  return [...incoming.entries()]
    .filter(([_, links]) => links.length === 0)
    .map(([file]) => file)
    .sort();
}

export function getDeadends(vault: VaultInfo): string[] {
  const { outgoing } = buildLinkIndex(vault);
  return [...outgoing.entries()]
    .filter(([_, links]) => links.length === 0)
    .map(([file]) => file)
    .sort();
}
