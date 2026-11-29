import { type MapOptions, type MapRow, map } from "@shiftlabs/napkin-engine";
import { effectiveConfig } from "../utils/config.js";
import { FileSource } from "../utils/file-source.js";
import {
  loadOverviewCache,
  saveOverviewCache,
} from "../utils/overview-cache.js";
import type { VaultInfo } from "../utils/vault.js";
import { vaultSearchIndex } from "./search.js";

/** A map row under its vault folder path. */
export interface OverviewFolder extends Omit<MapRow, "group"> {
  path: string;
}

export interface VaultOverview {
  /** The vault's about: NAPKIN.md. */
  context?: string;
  overview: OverviewFolder[];
  warnings?: string[];
}

/**
 * Overview tuning. Every field falls back to the vault's config when
 * omitted, so a caller that owns these values in code can pass them
 * explicitly and never inherit a vault's stored defaults.
 */
export type OverviewOptions = MapOptions;

/** Levels 1 and 2 for a vault: its about and its map. */
export function getOverview(
  vault: VaultInfo,
  opts?: OverviewOptions,
): VaultOverview {
  const config = effectiveConfig(vault);
  const mapOptions = {
    depth: opts?.depth ?? config.overview.depth,
    keywords: opts?.keywords ?? config.overview.keywords,
    collapse: opts?.collapse ?? config.overview.collapse,
  };

  // Whole-vault cache: one stat pass instead of reading + tokenizing every
  // note. Any file add/remove/touch changes the revision; NAPKIN.md is a
  // vault .md file, so context changes invalidate too. Resolved options are
  // part of the key because they change the result; the version prefix
  // invalidates results from older keyword algorithms.
  const source = new FileSource(vault);
  const revision = source.revision();
  const optionsKey = `v6|${mapOptions.depth}|${mapOptions.keywords}|${mapOptions.collapse}|${config.templates.folder}`;
  const cached = loadOverviewCache<VaultOverview>(
    vault.napkinDir,
    revision,
    optionsKey,
  );
  if (cached) return cached;

  const snapshot = source.snapshot();
  const { rows, warnings } = map(
    snapshot,
    mapOptions,
    vaultSearchIndex(vault, snapshot),
  );

  const result: VaultOverview = {
    ...(snapshot.about ? { context: snapshot.about } : {}),
    overview: rows.map(({ group, ...row }) => ({ path: group, ...row })),
    ...(warnings.length > 0 ? { warnings } : {}),
  };

  saveOverviewCache(vault.napkinDir, {
    fingerprint: snapshot.revision,
    optionsKey,
    result,
  });
  return result;
}
