import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { DEFAULT_CONFIG } from "./config.js";
import { cliRoot, openVault } from "./vault.js";

let tmp: string;

beforeEach(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "napkin-root-")));
});

afterEach(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("openVault: root is root", () => {
  test("the given directory is the root; .napkin/ sits inside it", () => {
    fs.mkdirSync(path.join(tmp, ".napkin"));
    const vault = openVault(tmp);
    expect(vault.root).toBe(tmp);
    expect(vault.napkinDir).toBe(path.join(tmp, ".napkin"));
    expect(vault.name).toBe(path.basename(tmp));
  });

  test("never walks up to a parent's .napkin/", () => {
    fs.mkdirSync(path.join(tmp, ".napkin"));
    const sub = path.join(tmp, "notes", "deep");
    fs.mkdirSync(sub, { recursive: true });
    expect(openVault(sub).root).toBe(sub);
  });

  test("a stored `vault` key in config.json changes nothing", () => {
    fs.mkdirSync(path.join(tmp, ".napkin"));
    fs.writeFileSync(
      path.join(tmp, ".napkin", "config.json"),
      JSON.stringify({ vault: { root: "../elsewhere" } }),
    );
    expect(openVault(tmp).root).toBe(tmp);
  });

  test("a new root gets .napkin/config.json and an empty NAPKIN.md", () => {
    openVault(tmp);
    expect(fs.existsSync(path.join(tmp, ".napkin", "config.json"))).toBe(true);
    expect(fs.readFileSync(path.join(tmp, "NAPKIN.md"), "utf-8")).toBe("");
    expect(fs.existsSync(path.join(tmp, ".obsidian"))).toBe(false);
  });

  test("an existing .napkin/ without config.json gets the defaults", () => {
    fs.mkdirSync(path.join(tmp, ".napkin"));
    openVault(tmp);
    const config = JSON.parse(
      fs.readFileSync(path.join(tmp, ".napkin", "config.json"), "utf-8"),
    );
    expect(config).toEqual(DEFAULT_CONFIG);
    expect(fs.existsSync(path.join(tmp, "NAPKIN.md"))).toBe(false);
  });

  test("an existing NAPKIN.md is kept", () => {
    fs.writeFileSync(path.join(tmp, "NAPKIN.md"), "# Mine");
    openVault(tmp);
    expect(fs.readFileSync(path.join(tmp, "NAPKIN.md"), "utf-8")).toBe(
      "# Mine",
    );
  });

  test("an injected config writes no config.json", () => {
    const vault = openVault(tmp, DEFAULT_CONFIG);
    expect(vault.config).toBe(DEFAULT_CONFIG);
    expect(fs.existsSync(path.join(tmp, ".napkin"))).toBe(true);
    expect(fs.existsSync(path.join(tmp, ".napkin", "config.json"))).toBe(false);
  });
});

describe("cliRoot: where the CLI works", () => {
  test("--vault is taken as given", () => {
    expect(cliRoot("/some/where", tmp)).toBe("/some/where");
  });

  test("finds the nearest .napkin/ at or above cwd", () => {
    fs.mkdirSync(path.join(tmp, ".napkin"));
    const sub = path.join(tmp, "notes", "deep");
    fs.mkdirSync(sub, { recursive: true });
    expect(cliRoot(undefined, sub)).toBe(tmp);
    expect(cliRoot(undefined, tmp)).toBe(tmp);
  });

  test("a .napkin file is not a vault", () => {
    fs.writeFileSync(path.join(tmp, ".napkin"), "");
    const sub = path.join(tmp, "plain");
    fs.mkdirSync(sub);
    expect(cliRoot(undefined, sub)).toBe(sub);
  });

  test("falls back to cwd when no .napkin/ is found", () => {
    const sub = path.join(tmp, "plain");
    fs.mkdirSync(sub);
    // No .napkin/ in tmp or above it (tmpdir is assumed clean).
    expect(cliRoot(undefined, sub)).toBe(sub);
  });
});
