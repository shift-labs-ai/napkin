import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { captureJson, createTempVault } from "../utils/test-helpers.js";
import { vault } from "./vault.js";

let v: ReturnType<typeof createTempVault>;

beforeEach(() => {
  v = createTempVault({
    "README.md": "# Vault",
    "Projects/note.md": "note",
    "Resources/guide.md": "guide",
  });
});

afterEach(() => {
  v.cleanup();
});

describe("vault command", () => {
  test("outputs json with vault info", async () => {
    const data = await captureJson(() =>
      vault({ json: true, vault: v.projectPath }),
    );
    expect(data.name).toBeTruthy();
    expect(data.path).toBe(v.contentPath);
    expect(data.files).toBe(3);
    expect(data.folders).toBe(2);
    expect(data.size).toBeGreaterThan(0);
  });
});
