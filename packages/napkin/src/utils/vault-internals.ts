/**
 * What is never vault content, and where napkin's own files live.
 * Every walker (file listing, folder listing, vault sizing) asks `isSkipped`,
 * and every internal-file writer (config, caches) writes into NAPKIN_DIR —
 * a new cache file or skipped name is registered here, nowhere else.
 */

/** `<root>/.napkin/`: napkin's config and caches. */
export const NAPKIN_DIR = ".napkin";

/** Unified config, written by utils/config.ts. */
export const CONFIG_FILE = "config.json";
/** Search index cache, written by utils/search-cache.ts. */
export const SEARCH_CACHE_FILE = "search-cache.json";
/** Overview result cache, written by utils/overview-cache.ts. */
export const OVERVIEW_CACHE_FILE = "overview-cache.json";

/** Unhidden names no walker enters or lists. */
export const SKIP_NAMES: ReadonlySet<string> = new Set(["node_modules"]);

/**
 * Whether a walker passes over the entry `name`, file or directory: every
 * hidden one (.napkin/, .git/, .obsidian/, .trash/, .github/, .DS_Store, …)
 * holds tooling rather than notes, and so do SKIP_NAMES.
 */
export function isSkipped(name: string): boolean {
  return name.startsWith(".") || SKIP_NAMES.has(name);
}
