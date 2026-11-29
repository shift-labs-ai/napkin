/**
 * Where napkin's own files live. Every internal-file writer (config, caches)
 * writes into NAPKIN_DIR, which no walker ever lists (see utils/ignore.ts);
 * a new cache file is registered here, nowhere else.
 */

/** `<root>/.napkin/`: napkin's config and caches. */
export const NAPKIN_DIR = ".napkin";

/** Unified config, written by utils/config.ts. */
export const CONFIG_FILE = "config.json";
/** Search index cache, written by utils/search-cache.ts. */
export const SEARCH_CACHE_FILE = "search-cache.json";
/** Overview result cache, written by utils/overview-cache.ts. */
export const OVERVIEW_CACHE_FILE = "overview-cache.json";
