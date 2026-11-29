import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  createSearchIndex,
  map,
  memorySource,
  type Snapshot,
  search,
} from "@shiftlabs/napkin-sdk";
import { Napkin } from "../sdk.js";
import { FileSource } from "./file-source.js";
import { computeFingerprint } from "./fingerprint.js";
import { createTempVault } from "./test-helpers.js";

const FILES: Record<string, string> = {
  "NAPKIN.md": "# Team KB\nHow the team ships.\n",
  "_about.md": "Root folder notes.",
  "README.md": "# Readme\nStart with [[deploy]].",
  "guides/_about.md": "---\ndescription: How we ship.\n---\n# Guides",
  "guides/deploy.md": "# Deploy\nRolling kubernetes deploys. See [[rollback]].",
  "guides/rollback.md": "# Rollback\nReverting a kubernetes release.",
  "people/dana.md": "# Dana\nOwns payroll. [[guides/rollback]] [[missing]]",
  "Templates/Person.md": "# {{title}}\nkubernetes placeholder",
};

let v: ReturnType<typeof createTempVault>;
let snapshot: Snapshot;

beforeEach(() => {
  v = createTempVault(FILES);
  snapshot = new FileSource(v.vault).snapshot();
});

afterEach(() => {
  v.cleanup();
});

const note = (ref: string) => snapshot.notes.find((n) => n.ref === ref);

describe("FileSource maps a vault onto a snapshot", () => {
  test("paths are refs, folders are groups, basenames are titles", () => {
    expect(note("guides/deploy.md")).toMatchObject({
      group: "guides",
      title: "deploy",
    });
    expect(note("README.md")?.group).toBe("/");
  });

  test("NAPKIN.md is the about; _about.md is its folder's about", () => {
    expect(snapshot.about).toBe("# Team KB\nHow the team ships.");
    const about = (p: string) => snapshot.groups.find((g) => g.path === p);
    expect(about("/")?.about).toBe(FILES["_about.md"]);
    expect(about("guides")?.about).toBe(FILES["guides/_about.md"]);
    expect(about("people")?.about).toBeUndefined();
  });

  test("about notes and templates carry their role", () => {
    expect(note("NAPKIN.md")?.role).toBe("about");
    expect(note("guides/_about.md")?.role).toBe("about");
    expect(note("Templates/Person.md")?.role).toBe("template");
    expect(note("guides/deploy.md")?.role).toBeUndefined();
  });

  test("wikilinks resolve to refs; unresolved links are dropped", () => {
    expect(note("README.md")?.links).toEqual(["guides/deploy.md"]);
    expect(note("people/dana.md")?.links).toEqual(["guides/rollback.md"]);
  });

  test("the revision is the vault fingerprint", () => {
    expect(snapshot.revision).toBe(computeFingerprint(v.contentPath));
    expect(new FileSource(v.vault).revision()).toBe(snapshot.revision);
  });
});

describe("a vault answers the same through files or memory", () => {
  // The same notes, handed to the engine by a source with no disk.
  const inMemory = () =>
    memorySource({
      about: snapshot.about,
      groups: snapshot.groups,
      notes: snapshot.notes,
    }).snapshot();

  test("map", () => {
    const n = new Napkin(v.projectPath);
    const fromFiles = n.overview().overview;
    const fromMemory = map(inMemory()).rows.map(({ group, ...row }) => ({
      path: group,
      ...row,
    }));
    expect(fromMemory).toEqual(fromFiles);
  });

  test("search", () => {
    const n = new Napkin(v.projectPath);
    const fromFiles = n.search("kubernetes").map((r) => [r.file, r.score]);
    const fromMemory = search(createSearchIndex(inMemory()), "kubernetes").map(
      (h) => [h.ref, h.score],
    );
    expect(fromMemory).toEqual(fromFiles);
  });
});
