import { afterEach, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import { Napkin } from "../napkin.js";
import { DEFAULT_CONFIG, type NapkinConfig } from "./config.js";
import { DEFAULT_IGNORE } from "./ignore.js";
import { createTempVault } from "./test-helpers.js";

/**
 * The vault's ignore filter is the one answer to "is this content?". These
 * tests drive every surface that walks the vault — file and folder listing,
 * vault size, search, the map and resolution by name — and fail when any of
 * them disagrees with the filter.
 */

const FILES: Record<string, string> = {
  "notes/kept.md": "# Kept\nzephyr kept note",
  "notes/drafts/wip.md": "# Wip\nzephyr draft note",
  "notes/secret.private.md": "# Secret\nzephyr private note",
  ".github/guide.md": "# Guide\nzephyr contributing guide",
  ".trash/old.md": "# Old\nzephyr deleted note",
  "node_modules/pkg/readme.md": "# Pkg\nzephyr dependency readme",
  "venv/lib/site.md": "# Site\nzephyr virtualenv",
  "build/report.md": "# Report\nzephyr build report note",
};

let v: ReturnType<typeof createTempVault>;

afterEach(() => v.cleanup());

function surfaces(config?: NapkinConfig) {
  v = createTempVault(FILES, config);
  const n = new Napkin(v.root);
  return {
    files: n.fileList({ ext: "md" }),
    folders: n.folders(),
    searched: n
      .search("zephyr", { limit: 50 })
      .map((r) => r.file)
      .sort(),
    mapped: n.overview().overview.reduce((sum, row) => sum + row.notes, 0),
    size: n.info().size,
    n,
  };
}

describe("the default ignore list", () => {
  test("hides hidden entries and dependency folders, keeps note folders", () => {
    const s = surfaces();
    const notes = [
      "build/report.md",
      "notes/drafts/wip.md",
      "notes/kept.md",
      "notes/secret.private.md",
    ];
    expect(s.files).toEqual(notes);
    expect(s.searched).toEqual(notes);
    expect(s.mapped).toBe(notes.length);
    expect(s.folders).toEqual(["build", "notes", "notes/drafts"]);
    const bytes = notes.reduce(
      (sum, f) => sum + fs.statSync(path.join(v.root, f)).size,
      0,
    );
    expect(s.size).toBe(bytes);
  });

  test("is the vault's whole list when it configures none", () => {
    expect(DEFAULT_CONFIG.ignore).toEqual([]);
    expect(DEFAULT_IGNORE).toContain(".*");
    expect(DEFAULT_IGNORE).toContain("node_modules/");
  });
});

describe("a vault's ignore list", () => {
  test("adds patterns, and `!` re-includes a default", () => {
    const s = surfaces({
      ...DEFAULT_CONFIG,
      ignore: ["drafts/", "*.private.md", "/build/", "!.github/"],
    });
    const notes = [".github/guide.md", "notes/kept.md"];
    expect(s.files).toEqual(notes);
    expect(s.searched).toEqual(notes);
    expect(s.mapped).toBe(notes.length);
    expect(s.folders).toEqual([".github", "notes"]);
  });

  test("an ignored note does not resolve, by name or by path", () => {
    const { n } = surfaces({ ...DEFAULT_CONFIG, ignore: ["drafts/"] });
    expect(() => n.read("wip")).toThrow("File not found");
    expect(() => n.read("notes/drafts/wip.md")).toThrow("File not found");
    expect(n.read("kept").path).toBe("notes/kept.md");
  });

  test("cannot make .napkin/ content", () => {
    const { n } = surfaces({ ...DEFAULT_CONFIG, ignore: ["!.napkin/"] });
    expect(n.fileList().some((f) => f.startsWith(".napkin"))).toBe(false);
    expect(n.folders()).not.toContain(".napkin");
  });
});
