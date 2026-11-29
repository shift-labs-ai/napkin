/**
 * The closed set of napkin/tooling artifacts that are never vault content.
 * Every walker (file listing, folder listing, vault sizing) skips SKIP_DIRS,
 * and every internal-file writer (config, caches) writes into NAPKIN_DIR —
 * a new cache file or skip directory is registered here, nowhere else.
 */

/** `<root>/.napkin/`: napkin's config and caches. */
export const NAPKIN_DIR = ".napkin";

/** Unified config, written by utils/config.ts. */
export const CONFIG_FILE = "config.json";
/** Search index cache, written by utils/search-cache.ts. */
export const SEARCH_CACHE_FILE = "search-cache.json";
/** Overview result cache, written by utils/overview-cache.ts. */
export const OVERVIEW_CACHE_FILE = "overview-cache.json";

/** Directories no vault walker ever descends into. */
export const SKIP_DIRS: ReadonlySet<string> = new Set([
  NAPKIN_DIR,
  ".obsidian",
  ".git",
  ".trash",
  ".nanny",
  "node_modules",
]);
