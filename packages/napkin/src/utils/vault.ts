import * as fs from "node:fs";
import * as path from "node:path";
import { ensureVaultConfig, type NapkinConfig } from "./config.js";
import { CONTEXT_FILE } from "./file-source.js";
import { NAPKIN_DIR } from "./vault-internals.js";

export interface VaultInfo {
  /** Vault display name: the root directory's name. */
  name: string;
  /** The vault root. Every note lives under it. */
  root: string;
  /** `<root>/.napkin/`: config.json and the caches, never content. */
  napkinDir: string;
  /**
   * Configuration supplied in code. When set it is the whole configuration:
   * every read goes through `effectiveConfig`, and config.json is never
   * consulted for this vault.
   */
  config?: NapkinConfig;
}

/** Whether `root` is a vault: it holds a .napkin/ directory. */
export function isVault(root: string): boolean {
  return (
    fs
      .statSync(path.join(root, NAPKIN_DIR), { throwIfNoEntry: false })
      ?.isDirectory() ?? false
  );
}

/**
 * `<root>/.napkin/`, created when missing, with a config.json holding the
 * defaults unless it has one or the configuration is injected (then the
 * settings live in the caller's source, and a file written here would be a
 * stale copy this instance ignores and a later one obeys). Returns whether
 * .napkin/ was new.
 */
export function ensureNapkinDir(root: string, config?: NapkinConfig): boolean {
  const napkinDir = path.join(root, NAPKIN_DIR);
  const created = !isVault(root);
  if (created) fs.mkdirSync(napkinDir, { recursive: true });
  if (!config) ensureVaultConfig(napkinDir);
  return created;
}

/**
 * The vault rooted at `root`, taken as given: no walking up, no layouts.
 * A root without .napkin/ becomes a vault on first use, with an empty
 * NAPKIN.md when there is none.
 */
export function openVault(root: string, config?: NapkinConfig): VaultInfo {
  const resolved = path.resolve(root);
  if (ensureNapkinDir(resolved, config)) {
    const context = path.join(resolved, CONTEXT_FILE);
    if (!fs.existsSync(context)) fs.writeFileSync(context, "");
  }

  return {
    name: path.basename(resolved),
    root: resolved,
    napkinDir: path.join(resolved, NAPKIN_DIR),
    ...(config ? { config } : {}),
  };
}

/**
 * The root the CLI works on: `--vault` as given, otherwise the nearest
 * directory at or above `cwd` that holds .napkin/ (as git finds .git/), and
 * `cwd` itself when none does.
 */
export function cliRoot(vault?: string, cwd = process.cwd()): string {
  if (vault) return vault;
  for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
    if (isVault(dir)) return dir;
    if (path.dirname(dir) === dir) return cwd;
  }
}
