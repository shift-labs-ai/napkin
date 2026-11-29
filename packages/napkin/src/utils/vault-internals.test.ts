import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import { getOverview } from "../core/overview.js";
import { searchVault } from "../core/search.js";
import { getVaultMetadata } from "../core/vault.js";
import { listFiles, listFolders } from "./files.js";
import { createTempVault } from "./test-helpers.js";
import {
  CONFIG_FILE,
  NAPKIN_DIR,
  OVERVIEW_CACHE_FILE,
  SEARCH_CACHE_FILE,
  SKIP_NAMES,
} from "./vault-internals.js";

/**
 * Ownership pin for the vault-internals taxonomy.
 *
 * `isSkipped` is the single source of truth for what is napkin/tooling rather
 * than vault content, and NAPKIN_DIR is where every internal file lives.
 * These tests fail when:
 *  - a walker (listFiles, listFolders, vault size) stops asking `isSkipped`
 *    and a skipped entry leaks into its output, so the walkers disagree, or
 *  - an internal-file writer starts writing outside .napkin/.
 */

describe("vault-internals ownership", () => {
  test("every walker passes over hidden entries and SKIP_NAMES alike", () => {
    const vault = createTempVault({ "real/note.md": "# Real note" });
    try {
      const skipped = [".git", ".obsidian", ".trash", ".github", ...SKIP_NAMES];
      for (const dir of skipped) {
        fs.mkdirSync(path.join(vault.root, dir), { recursive: true });
        fs.writeFileSync(path.join(vault.root, dir, "junk.md"), "# Hidden");
      }
      fs.writeFileSync(path.join(vault.root, ".DS_Store"), "junk");
      fs.writeFileSync(path.join(vault.root, "real", ".hidden.md"), "# Hidden");

      expect(listFiles(vault.root, { ext: "md" })).toEqual(["real/note.md"]);
      expect(listFolders(vault.root)).toEqual(["real"]);

      const meta = getVaultMetadata(vault.vault);
      expect(meta.files).toBe(1);
      expect(meta.size).toBe(
        fs.statSync(path.join(vault.root, "real/note.md")).size,
      );
    } finally {
      vault.cleanup();
    }
  });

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
      expect(listFiles(vault.root)).toEqual(["note.md"]);
    } finally {
      vault.cleanup();
    }
  });
});
