import { describe, expect, test } from "bun:test";
import { parseFrontmatter } from "@shiftlabs/napkin-engine";
import { removeProperty, setProperty } from "./frontmatter.js";

describe("setProperty", () => {
  test("adds property to existing frontmatter", () => {
    const content = "---\ntitle: Hello\n---\nBody";
    const result = setProperty(content, "status", "draft");
    const parsed = parseFrontmatter(result);
    expect(parsed.properties.title).toBe("Hello");
    expect(parsed.properties.status).toBe("draft");
    expect(parsed.body).toContain("Body");
  });

  test("creates frontmatter if none exists", () => {
    const result = setProperty("Just body", "title", "New");
    const parsed = parseFrontmatter(result);
    expect(parsed.properties.title).toBe("New");
    expect(parsed.body).toContain("Just body");
  });

  test("overwrites existing property", () => {
    const content = "---\ntitle: Old\n---\nBody";
    const result = setProperty(content, "title", "New");
    const parsed = parseFrontmatter(result);
    expect(parsed.properties.title).toBe("New");
  });
});

describe("removeProperty", () => {
  test("removes a property", () => {
    const content = "---\ntitle: Hello\nstatus: draft\n---\nBody";
    const result = removeProperty(content, "status");
    const parsed = parseFrontmatter(result);
    expect(parsed.properties.title).toBe("Hello");
    expect(parsed.properties.status).toBeUndefined();
  });

  test("removes frontmatter block when last property removed", () => {
    const content = "---\ntitle: Hello\n---\nBody";
    const result = removeProperty(content, "title");
    expect(result).not.toContain("---");
    expect(result).toContain("Body");
  });
});
