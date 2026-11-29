import * as fs from "node:fs";
import * as path from "node:path";
import { MAP_DEFAULTS, SEARCH_DEFAULTS } from "@shiftlabs/napkin-sdk";
import type { VaultInfo } from "./vault.js";
import { CONFIG_FILE } from "./vault-internals.js";

export interface VaultLayout {
  /** Content root relative to .napkin/ dir (e.g. ".." for sibling layout) */
  root: string;
}

export interface NapkinConfig {
  vault?: VaultLayout;
  overview: {
    depth: number;
    /** Max keywords per folder row; 0 = quality-governed, no cap. */
    keywords: number;
    /** Roll up numerous, lexically homogeneous sibling folders into one row. */
    collapse: boolean;
  };
  search: {
    limit: number;
    snippetLines: number;
  };
  templates: {
    folder: string;
  };
}

/** The sibling layout: content in the project dir, .napkin/ beside it. */
export const SIBLING_VAULT_LAYOUT: VaultLayout = {
  root: "..",
};

/** The engine's own defaults, plus the vault's templates folder. */
export const DEFAULT_CONFIG: NapkinConfig = {
  overview: { ...MAP_DEFAULTS },
  search: { ...SEARCH_DEFAULTS },
  templates: {
    folder: "Templates",
  },
};

/**
 * A private, immutable copy of a caller-supplied config.
 *
 * Copied so later edits to the caller's object cannot change an instance
 * already built from it; frozen so the instance cannot hand out a
 * configuration the caller can mutate underneath it.
 */
export function freezeConfig(config: NapkinConfig): NapkinConfig {
  return deepFreeze(structuredClone(config));
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    for (const nested of Object.values(value)) deepFreeze(nested);
    Object.freeze(value);
  }
  return value;
}

/**
 * The configuration in force for a vault: the one supplied in code at
 * construction, or the vault's config.json.
 *
 * Every internal read goes through here, and `loadConfig` is private to
 * this module, so reaching a vault's settings without honouring injection
 * is a compile error rather than a bug to be found later.
 */
export function effectiveConfig(vault: VaultInfo): NapkinConfig {
  return vault.config ?? loadConfig(vault.configPath);
}

/**
 * Load napkin config from config.json in the .napkin/ directory.
 * Missing fields fall back to defaults.
 */
function loadConfig(napkinDir: string): NapkinConfig {
  const configPath = path.join(napkinDir, CONFIG_FILE);
  if (!fs.existsSync(configPath)) return { ...DEFAULT_CONFIG };
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, "utf-8"));
    return deepMerge(DEFAULT_CONFIG, raw);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * Save napkin config to config.json in the .napkin/ directory.
 */
export function saveConfig(napkinDir: string, config: NapkinConfig): void {
  const configPath = path.join(napkinDir, CONFIG_FILE);
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

/**
 * Write the config a new vault starts with — defaults in the sibling
 * layout — unless the vault already has one.
 */
export function ensureVaultConfig(napkinDir: string): void {
  if (fs.existsSync(path.join(napkinDir, CONFIG_FILE))) return;
  saveConfig(napkinDir, { ...DEFAULT_CONFIG, vault: SIBLING_VAULT_LAYOUT });
}

/**
 * Update specific config fields and save.
 */
export function updateConfig(
  napkinDir: string,
  partial: Record<string, unknown>,
): NapkinConfig {
  const current = loadConfig(napkinDir);
  const updated = deepMerge(current, partial) as NapkinConfig;
  saveConfig(napkinDir, updated);
  return updated;
}

type PlainObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is PlainObject {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Merge `source` over `target`, recursing into nested plain objects. */
function deepMerge<T extends object>(target: T, source: PlainObject): T {
  const result = { ...target } as PlainObject;
  for (const [key, srcVal] of Object.entries(source)) {
    const tgtVal = result[key];
    result[key] =
      isPlainObject(srcVal) && isPlainObject(tgtVal)
        ? deepMerge(tgtVal, srcVal)
        : srcVal;
  }
  return result as T;
}
