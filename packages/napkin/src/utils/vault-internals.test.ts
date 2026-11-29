import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import { getOverview } from "../core/overview.js";
import { searchVault } from "../core/search.js";
import { listFiles } from "./files.js";
import { createTempVault } from "./test-helpers.js";
import {
  CONFIG_FILE,
  NAPKIN_DIR,
  OVERVIEW_CACHE_FILE,
  SEARCH_CACHE_FILE,
} from "./vault-internals.js";

/**
 * Ownership pin for napkin's own files: every internal-file writer (config,
 * caches) writes into NAPKIN_DIR, and each file it writes is registered in
 * vault-internals. Fails when a writer starts writing elsewhere or adds a
 * file nobody registered.
 */

describe("vault-internals ownership", () => {
  test("config and caches are written into .napkin/ and nowhere else", () => {
    const vault = createTempVault({ "note.md": "# Note\nkubernetes ingress" });
    try {
      getOverview(vault.vault);
      searchVault(vault.vault, "kubernetes");

      expect(fs.readdirSync(vault.root).sort()).toEqual([
        NAPKIN_DIR,
        "note.md",
      ]);
      expect(fs.readdirSync(vault.vault.napkinDir).sort()).toEqual(
        [CONFIG_FILE, OVERVIEW_CACHE_FILE, SEARCH_CACHE_FILE].sort(),
      );
      expect(listFiles(vault.vault)).toEqual(["note.md"]);
    } finally {
      vault.cleanup();
    }
  });
});
