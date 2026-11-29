import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import { captureJson, createTempVault } from "../utils/test-helpers.js";
import {
  properties,
  propertyRead,
  propertyRemove,
  propertySet,
} from "./properties.js";

let v: ReturnType<typeof createTempVault>;

beforeEach(() => {
  v = createTempVault({
    "note1.md": "---\ntitle: Alpha\nstatus: draft\n---\nBody",
    "note2.md": "---\ntitle: Beta\n---\nBody",
    "note3.md": "No frontmatter",
  });
});

afterEach(() => {
  v.cleanup();
});

describe("properties", () => {
  test("lists all properties", async () => {
    const data = await captureJson(() =>
      properties({ json: true, vault: v.projectPath }),
    );
    expect(data.properties).toContain("title");
    expect(data.properties).toContain("status");
  });

  test("returns counts", async () => {
    const data = await captureJson(() =>
      properties({ json: true, vault: v.projectPath, counts: true }),
    );
    const p = data.properties as Record<string, number>;
    expect(p.title).toBe(2);
    expect(p.status).toBe(1);
  });

  test("returns total", async () => {
    const data = await captureJson(() =>
      properties({ json: true, vault: v.projectPath, total: true }),
    );
    expect(data.total).toBe(2);
  });

  test("sorts by name, or by count with --sort count", async () => {
    const byName = await captureJson(() =>
      properties({ json: true, vault: v.projectPath }),
    );
    expect(byName.properties).toEqual(["status", "title"]);

    const byCount = await captureJson(() =>
      properties({ json: true, vault: v.projectPath, sort: "count" }),
    );
    expect(byCount.properties).toEqual(["title", "status"]);
  });
});

describe("propertyRead", () => {
  test("reads a property value", async () => {
    const data = await captureJson(() =>
      propertyRead({
        json: true,
        vault: v.projectPath,
        file: "note1",
        name: "title",
      }),
    );
    expect(data.value).toBe("Alpha");
  });
});

describe("propertySet", () => {
  test("sets a property", async () => {
    await captureJson(() =>
      propertySet({
        json: true,
        vault: v.projectPath,
        file: "note1",
        name: "priority",
        value: "high",
      }),
    );
    const content = fs.readFileSync(
      path.join(v.contentPath, "note1.md"),
      "utf-8",
    );
    expect(content).toContain("priority: high");
  });
});

describe("propertyRemove", () => {
  test("removes a property", async () => {
    await captureJson(() =>
      propertyRemove({
        json: true,
        vault: v.projectPath,
        file: "note1",
        name: "status",
      }),
    );
    const content = fs.readFileSync(
      path.join(v.contentPath, "note1.md"),
      "utf-8",
    );
    expect(content).not.toContain("status");
    expect(content).toContain("title: Alpha");
  });
});
