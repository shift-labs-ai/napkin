import * as path from "node:path";
import ignore from "ignore";
import { effectiveConfig } from "./config.js";
import type { VaultInfo } from "./vault.js";
import { NAPKIN_DIR } from "./vault-internals.js";

/**
 * What no vault holds as notes: hidden entries (.git, .obsidian, .trash,
 * .venv, …) and dependency folders. A vault's own `ignore` list is applied
 * after these, so it adds to them and can re-include any with `!`. Names
 * that are plausible note folders (build, dist, vendor, out, …) are left to
 * each vault.
 */
export const DEFAULT_IGNORE: readonly string[] = [
  ".*",
  "node_modules/",
  "bower_components/",
  "jspm_packages/",
  "__pycache__/",
  "venv/",
  "site-packages/",
  "*.egg-info/",
];

/**
 * Whether the root-relative path `rel` is not content. Directories pass
 * `isDir`, so `dir/` patterns match them.
 */
export type IgnoreFilter = (rel: string, isDir: boolean) => boolean;

/**
 * The vault's content filter: DEFAULT_IGNORE, then the configured `ignore`
 * list, in gitignore syntax. .napkin/ is always ignored; no pattern makes
 * napkin's own state into notes. Every walker asks this one filter, so
 * listing, the map, search, the fingerprint and sizing agree.
 */
export function ignoreFilter(vault: VaultInfo): IgnoreFilter {
  const patterns = ignore()
    .add([...DEFAULT_IGNORE])
    .add(effectiveConfig(vault).ignore);
  return (rel, isDir) => {
    const posix = rel.split(path.sep).join("/");
    if (posix === NAPKIN_DIR || posix.startsWith(`${NAPKIN_DIR}/`)) return true;
    return patterns.ignores(isDir ? `${posix}/` : posix);
  };
}
