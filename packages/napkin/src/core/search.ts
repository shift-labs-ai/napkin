import {
  backlinkCounts,
  createSearchIndex,
  inGroup,
  type SearchIndex,
  type SerializedIndex,
  type Snapshot,
  search,
} from "@shiftlabs/napkin-engine";
import { effectiveConfig } from "../utils/config.js";
import { FileSource } from "../utils/file-source.js";
import { fingerprintOf } from "../utils/fingerprint.js";
import {
  loadSearchCache,
  type SearchCacheData,
  saveSearchCache,
} from "../utils/search-cache.js";
import type { VaultInfo } from "../utils/vault.js";

export interface SearchResult {
  file: string;
  score: number;
  links: number;
  modified: string;
  snippets: { line: number; text: string }[];
}

export interface SearchOptions {
  path?: string;
  limit?: number;
  snippetLines?: number;
  snippets?: boolean;
}

function relativeTime(mtimeMs: number): string {
  const diff = Date.now() - mtimeMs;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

/** `Projects/`, `./Projects` and `Projects` name the same folder. */
function normalizeFolder(folder: string | undefined): string | undefined {
  const clean = folder?.replace(/^(\.\/)+/, "").replace(/\/+$/, "");
  return clean ? clean : undefined;
}

/** The serialized index a cache entry holds: refs in document-id order. */
function fromCache(cached: SearchCacheData): SerializedIndex {
  return {
    index: cached.index,
    refs: [...cached.docs].sort((a, b) => a.id - b.id).map((d) => d.file),
  };
}

/**
 * A cache entry for `index`. The file keeps the shape every napkin
 * release reads (doc records and backlink counts), so vaults shared by
 * tools on different versions keep working.
 */
function toCache(
  fingerprint: string,
  index: SearchIndex,
  snapshot: Snapshot,
): SearchCacheData {
  const { index: json, refs } = index.serialize();
  const byRef = new Map(snapshot.notes.map((n) => [n.ref, n]));
  return {
    fingerprint,
    index: json,
    docs: refs.map((file, id) => ({
      id,
      file,
      basename: byRef.get(file)?.title ?? file,
      mtime: byRef.get(file)?.modified ?? 0,
    })),
    backlinkCounts: Object.fromEntries(backlinkCounts(snapshot)),
  };
}

/**
 * The vault's ranked search corpus over `snapshot`, restored from the
 * search cache when its fingerprint still matches, built and saved
 * otherwise. Search and the overview's keyword probes share it.
 */
export function vaultSearchIndex(
  vault: VaultInfo,
  snapshot: Snapshot,
  folder?: string,
): SearchIndex {
  const group = normalizeFolder(folder);
  // A folder-scoped index is cached under the fingerprint of that folder's
  // files, from the stamps the snapshot already holds.
  const fingerprint = group
    ? fingerprintOf(
        snapshot.notes
          .filter((n) => inGroup(n, group))
          .map((n) => ({ file: n.ref, mtime: n.modified ?? 0 })),
      )
    : snapshot.revision;
  const cached = loadSearchCache(vault.napkinDir, fingerprint);
  const index = createSearchIndex(snapshot, {
    group,
    ...(cached ? { from: fromCache(cached) } : {}),
  });
  if (!cached) {
    saveSearchCache(vault.napkinDir, toCache(fingerprint, index, snapshot));
  }
  return index;
}

/** The vault's search corpus, read fresh from disk. */
export function loadSearchCorpus(
  vault: VaultInfo,
  folder?: string,
): SearchIndex {
  return vaultSearchIndex(vault, new FileSource(vault).snapshot(), folder);
}

export function searchVault(
  vault: VaultInfo,
  query: string,
  opts?: SearchOptions,
): SearchResult[] {
  const config = effectiveConfig(vault);
  const hits = search(loadSearchCorpus(vault, opts?.path), query, {
    limit: opts?.limit ?? config.search.limit,
    snippetLines: opts?.snippetLines ?? config.search.snippetLines,
    snippets: opts?.snippets,
  });
  return hits.map((hit) => ({
    file: hit.ref,
    score: hit.score,
    links: hit.links,
    modified: relativeTime(hit.modified ?? 0),
    snippets: hit.snippets,
  }));
}
