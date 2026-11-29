import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createTempVault } from "../utils/test-helpers.js";
import {
  appendFile,
  createFile,
  deleteFile,
  moveFile,
  prependFile,
  readFile,
  renameFile,
} from "./crud.js";
import { getFileInfoResolved, getFolderInfo } from "./files.js";
import { scaffoldVault } from "./init.js";
import { getOutline } from "./outline.js";
import { readProperty, removeProperty, setProperty } from "./properties.js";
import { getWordCount } from "./wordcount.js";

let v: ReturnType<typeof createTempVault>;

beforeEach(() => {
  v = createTempVault({
    "README.md": "# Vault\nWelcome",
    "Projects/note.md":
      "---\ntitle: Note\ntags:\n  - project\n---\nBody content",
  });
});

afterEach(() => {
  v.cleanup();
});

// ─── Core functions throw on file not found ─────────────────────────

describe("core throws on file not found", () => {
  test("readFile throws with prefix", () => {
    expect(() => readFile(v.vault, "nonexistent")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("appendFile throws with prefix", () => {
    expect(() => appendFile(v.vault, "nonexistent", "text")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("prependFile throws with prefix", () => {
    expect(() => prependFile(v.vault, "nonexistent", "text")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("moveFile throws with prefix", () => {
    expect(() => moveFile(v.vault, "nonexistent", "dest")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("renameFile throws with prefix", () => {
    expect(() => renameFile(v.vault, "nonexistent", "new")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("deleteFile throws with prefix", () => {
    expect(() => deleteFile(v.vault, "nonexistent")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("getFileInfoResolved throws with prefix", () => {
    expect(() => getFileInfoResolved(v.vault, "nonexistent")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("getFolderInfo throws with prefix", () => {
    expect(() => getFolderInfo(v.vault, "nonexistent")).toThrow(
      "Folder not found: nonexistent",
    );
  });

  test("getOutline throws with prefix", () => {
    expect(() => getOutline(v.vault, "nonexistent")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("getWordCount throws with prefix", () => {
    expect(() => getWordCount(v.vault, "nonexistent")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("setProperty throws with prefix", () => {
    expect(() => setProperty(v.vault, "nonexistent", "key", "val")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("removeProperty throws with prefix", () => {
    expect(() => removeProperty(v.vault, "nonexistent", "key")).toThrow(
      "File not found: nonexistent",
    );
  });

  test("readProperty throws with prefix", () => {
    expect(() => readProperty(v.vault, "nonexistent", "key")).toThrow(
      "File not found: nonexistent",
    );
  });
});

// ─── Core functions never import output or call console/process ─────

describe("core module purity", () => {
  test("no core file imports from utils/output", async () => {
    const coreDir = path.join(__dirname);
    const coreFiles = fs
      .readdirSync(coreDir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    for (const file of coreFiles) {
      const content = fs.readFileSync(path.join(coreDir, file), "utf-8");
      expect(content).not.toContain("utils/output");
    }
  });

  test("no core file calls console.log or process.exit", async () => {
    const coreDir = path.join(__dirname);
    const coreFiles = fs
      .readdirSync(coreDir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    for (const file of coreFiles) {
      const content = fs.readFileSync(path.join(coreDir, file), "utf-8");
      expect(content).not.toContain("console.log");
      expect(content).not.toContain("console.error");
      expect(content).not.toContain("process.exit");
    }
  });
});

// ─── createFile ─────────────────────────────────────────────────────

describe("createFile", () => {
  test("throws on existing file without overwrite", () => {
    expect(() => createFile(v.vault, { name: "README" })).toThrow(
      "File already exists",
    );
  });

  test("throws on invalid template", () => {
    expect(() =>
      createFile(v.vault, { name: "Test", template: "nonexistent" }),
    ).toThrow("Template not found: nonexistent");
  });
});

// ─── Paths stay inside the vault ─────────────────────────────────

describe("paths stay inside the vault", () => {
  const outside = () => fs.readdirSync(path.dirname(v.root));

  test("writes that would leave the root are refused", () => {
    const before = outside();
    expect(() =>
      createFile(v.vault, { path: "../escaped", content: "x" }),
    ).toThrow("Outside the vault");
    expect(() => moveFile(v.vault, "README", "../moved.md")).toThrow(
      "Outside the vault",
    );
    expect(() => renameFile(v.vault, "README", "../renamed")).toThrow(
      "Outside the vault",
    );
    expect(() =>
      createFile(v.vault, { path: "/tmp/absolute", content: "x" }),
    ).toThrow("Outside the vault");
    expect(outside()).toEqual(before);
    expect(fs.existsSync(path.join(v.root, "README.md"))).toBe(true);
  });

  test("notes are never written into .napkin/ or an ignored path", () => {
    expect(() =>
      createFile(v.vault, { path: ".napkin/config", content: "x" }),
    ).toThrow("Ignored by the vault");
    expect(() =>
      createFile(v.vault, { path: "node_modules/x", content: "x" }),
    ).toThrow("Ignored by the vault");
    expect(fs.readdirSync(v.vault.napkinDir)).toEqual(["config.json"]);
  });

  test("reads that would leave the root are refused", () => {
    fs.writeFileSync(path.join(path.dirname(v.root), "secret.md"), "s");
    try {
      expect(() => readFile(v.vault, "../secret.md")).toThrow(
        "Outside the vault",
      );
      expect(() => getFolderInfo(v.vault, "..")).toThrow("Outside the vault");
    } finally {
      fs.rmSync(path.join(path.dirname(v.root), "secret.md"));
    }
  });
});

// ─── scaffoldVault ──────────────────────────────────────────────────

describe("scaffoldVault", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "napkin-init-core-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  test("an unknown template throws before anything is written", () => {
    expect(() => scaffoldVault(tmpDir, "doesnotexist")).toThrow(
      "Unknown template",
    );
    expect(fs.readdirSync(tmpDir)).toEqual([]);
  });
});

// ─── property operations ────────────────────────────────────────────

describe("property operations", () => {
  test("setProperty parses boolean values", () => {
    const result = setProperty(v.vault, "Projects/note.md", "draft", "true");
    expect(result.value).toBe(true);
  });

  test("setProperty parses number values", () => {
    const result = setProperty(v.vault, "Projects/note.md", "priority", "42");
    expect(result.value).toBe(42);
  });

  test("readProperty returns null for missing property", () => {
    const result = readProperty(v.vault, "Projects/note.md", "nonexistent");
    expect(result.value).toBeNull();
  });

  test("removeProperty returns removed key", () => {
    const result = removeProperty(v.vault, "Projects/note.md", "title");
    expect(result.removed).toBe("title");

    const check = readProperty(v.vault, "Projects/note.md", "title");
    expect(check.value).toBeNull();
  });
});
