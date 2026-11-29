import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import { getFileInfo, listFiles, listFolders, resolveFile } from "./files.js";
import { createTempVault } from "./test-helpers.js";

let vault: ReturnType<typeof createTempVault>;

beforeEach(() => {
  vault = createTempVault({
    "README.md": "# My Vault\nWelcome to the vault.",
    "Projects/Active Projects.md":
      "# Active Projects\n- Project A\n- Project B",
    "Projects/K Logic/Meeting.md": "# Meeting Notes\nSome notes here.",
    "Resources/Runbooks/Deploy.md": "# Deploy\nStep 1\nStep 2",
    "Inbox/Daily/2026-02-24.md":
      "# Daily\n- [ ] Buy groceries\n- [x] Ship feature",
    "Templates/Daily Note.md": "# {{date}}\n\n## Tasks\n- [ ] ",
    "Templates/Meeting Note.md": "# Meeting: {{title}}\n\n## Notes\n",
    "image.png": "fake-png-data",
  });
});

afterEach(() => {
  vault.cleanup();
});

describe("listFiles", () => {
  test("lists all files", () => {
    const files = listFiles(vault.vault);
    expect(files.length).toBe(8);
  });

  test("filters by extension", () => {
    const files = listFiles(vault.vault, { ext: "md" });
    expect(files.length).toBe(7);
    for (const f of files) {
      expect(f).toEndWith(".md");
    }
  });

  test("filters by folder", () => {
    const files = listFiles(vault.vault, { folder: "Projects" });
    expect(files.length).toBe(2);
    for (const f of files) {
      expect(f).toMatch(/^Projects\//);
    }
  });

  test("returns empty for nonexistent folder", () => {
    const files = listFiles(vault.vault, { folder: "Nope" });
    expect(files).toEqual([]);
  });
});

describe("listFolders", () => {
  test("lists folders", () => {
    const folders = listFolders(vault.vault);
    expect(folders).toContain("Projects");
    expect(folders).toContain("Resources");
    expect(folders).toContain("Templates");
  });

  test("filters by parent folder", () => {
    const folders = listFolders(vault.vault, "Resources");
    expect(folders).toEqual(["Resources/Runbooks"]);
  });
});

describe("resolveFile", () => {
  test("resolves by exact path", () => {
    const result = resolveFile(vault.vault, "README.md");
    expect(result).toBe("README.md");
  });

  test("resolves by wikilink name", () => {
    const result = resolveFile(vault.vault, "Active Projects");
    expect(result).toBe("Projects/Active Projects.md");
  });

  test("resolves case-insensitively", () => {
    const result = resolveFile(vault.vault, "active projects");
    expect(result).toBe("Projects/Active Projects.md");
  });

  test("returns null for missing file", () => {
    const result = resolveFile(vault.vault, "nonexistent-file");
    expect(result).toBeNull();
  });
});

describe(".napkin/ beside the notes", () => {
  test("listFiles and listFolders never enter it", () => {
    expect(fs.existsSync(path.join(vault.root, ".napkin", "config.json"))).toBe(
      true,
    );
    expect(listFiles(vault.vault).some((f) => f.startsWith(".napkin"))).toBe(
      false,
    );
    expect(listFolders(vault.vault)).not.toContain(".napkin");
  });
});

describe("getFileInfo", () => {
  test("returns file info", () => {
    const info = getFileInfo(vault.vault, "README.md");
    expect(info.name).toBe("README");
    expect(info.extension).toBe("md");
    expect(info.size).toBeGreaterThan(0);
    expect(info.created).toBeGreaterThan(0);
    expect(info.modified).toBeGreaterThan(0);
  });
});
