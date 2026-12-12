import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  about,
  createSearchIndex,
  map,
  memorySource,
  type Note,
  read,
  search,
} from "./index.js";

/**
 * The engine over a source that never touches a disk: everything here runs
 * on notes built in memory.
 */

const NOTES: Note[] = [
  {
    ref: "guides/deploy",
    group: "guides",
    title: "Deploy",
    text: "# Deploy\nRolling deploys through the kubernetes ingress.\nSee [[Rollback]].",
    links: ["guides/rollback"],
    modified: 1_000,
  },
  {
    ref: "guides/rollback",
    group: "guides",
    title: "Rollback",
    text: "# Rollback\nReverting a bad kubernetes release.",
    modified: 2_000,
  },
  {
    ref: "people/dana",
    group: "people",
    title: "Dana",
    text: "# Dana\nOwns payroll and the ledger. Links [[Rollback]].",
    links: ["guides/rollback"],
    modified: 3_000,
  },
  {
    ref: "guides/about",
    group: "guides",
    title: "about",
    role: "about",
    text: "---\ndescription: How we ship and undo releases.\n---\n# Guides",
    modified: 1_500,
  },
  {
    ref: "templates/person",
    group: "templates",
    title: "Person",
    role: "template",
    text: "# {{title}}\nkubernetes placeholder",
    modified: 1_200,
  },
];

const source = memorySource({
  about: "# Team KB\nHow the team ships.",
  groups: [
    { path: "guides", about: NOTES[3].text },
    {
      path: "people",
      about: "# People\n\nOne note per person,\nwith their ownership.\n\nMore.",
    },
  ],
  notes: NOTES,
});
const snapshot = source.snapshot();

describe("the engine needs no filesystem", () => {
  test("no engine module imports a node: builtin", () => {
    const dir = import.meta.dir;
    const modules = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
    expect(modules.length).toBeGreaterThan(0);
    for (const file of modules) {
      const text = fs.readFileSync(path.join(dir, file), "utf-8");
      expect({ file, imports: text.match(/["']node:[^"']+["']/g) }).toEqual({
        file,
        imports: null,
      });
    }
  });
});

describe("Level 1: about", () => {
  test("is the source's about, verbatim", () => {
    expect(about(snapshot)).toBe("# Team KB\nHow the team ships.");
  });

  test("is absent when the source has none", () => {
    expect(about(memorySource({ notes: NOTES }).snapshot())).toBeUndefined();
  });
});

describe("Level 2: map", () => {
  const { rows, warnings } = map(snapshot);
  const row = (group: string) => rows.find((r) => r.group === group);

  test("one row per group of content notes; role notes stay off", () => {
    expect(rows.map((r) => r.group)).toEqual(["guides", "people"]);
    expect(row("guides")?.notes).toBe(2);
    expect(warnings).toEqual([]);
  });

  test("a group's about is summarized: description first", () => {
    expect(row("guides")?.about).toBe("How we ship and undo releases.");
  });

  test("a group's about is summarized: else its first paragraph", () => {
    expect(row("people")?.about).toBe(
      "One note per person, with their ownership.",
    );
  });

  test("roster titles find their notes", () => {
    expect(row("people")?.keywords).toContain("dana");
  });
});

describe("Level 2: map over Hebrew notes", () => {
  const notes: Note[] = [
    {
      ref: "procedures/cold-chain",
      group: "procedures",
      title: "שרשרת קירור במשלוח",
      text: "בודקים את המשאית בכל משלוח. מעל חמש מעלות דוחים את המטען.",
    },
    {
      ref: "procedures/count",
      group: "procedures",
      title: "ספירת מלאי חודשית",
      text: "סופרים את המחסן בסוף כל חודש. פער מעל שני אחוזים עובר למנהלת.",
    },
    {
      // Its name is one long word and one short: the vowel gate must let it by.
      ref: "procedures/temperature",
      group: "procedures",
      title: "הטמפרטורה בתנורים",
      text: "רושמים אותה פעמיים בלילה.",
    },
    {
      // Its name opens with a function word.
      ref: "staff/before-leaving",
      group: "staff",
      title: "לפני שהמשמרת מסתיימת",
      text: "מכבים את האור ונועלים את הדלת האחורית.",
    },
    {
      ref: "staff/safety",
      group: "staff",
      title: "Safety training הדרכת בטיחות",
      text: "כל עובד חדש עובר הדרכה. Gloves are mandatory.",
    },
  ];
  const hebrew = memorySource({ notes }).snapshot();
  const index = createSearchIndex(hebrew);
  const { rows } = map(hebrew, {}, index);
  const handles = rows.flatMap((r) => r.keywords);

  test("every note is found by a word the map shows", () => {
    for (const { ref } of notes) {
      const found = handles.some((h) =>
        search(index, h, { limit: 3 }).some((hit) => hit.ref === ref),
      );
      expect({ ref, found }).toEqual({ ref, found: true });
    }
  });

  test("a long word is a name, not noise", () => {
    expect(handles).toContain("הטמפרטורה בתנורים");
  });

  test("function words are not handles", () => {
    expect(handles.flatMap((h) => h.split(" "))).not.toContain("לפני");
  });
});

describe("Level 3: search", () => {
  const index = createSearchIndex(snapshot);

  test("hits carry the ref and title, best first", () => {
    const hits = search(index, "kubernetes");
    expect(hits.map((h) => h.ref)).toContain("guides/rollback");
    expect(hits[0].title).toBeTruthy();
    for (let i = 1; i < hits.length; i++) {
      expect(hits[i - 1].score).toBeGreaterThanOrEqual(hits[i].score);
    }
  });

  test("role notes are searchable", () => {
    expect(search(index, "placeholder").map((h) => h.ref)).toEqual([
      "templates/person",
    ]);
  });

  test("backlinks are counted across the whole snapshot", () => {
    const rollback = search(index, "reverting")[0];
    expect(rollback.ref).toBe("guides/rollback");
    expect(rollback.links).toBe(2);
  });

  test("snippets are the matching lines", () => {
    const [hit] = search(index, "payroll");
    expect(hit.snippets).toEqual([
      { line: 2, text: "Owns payroll and the ledger. Links [[Rollback]]." },
    ]);
    expect(search(index, "payroll", { snippets: false })[0].snippets).toEqual(
      [],
    );
  });

  test("a group-scoped index sees only that group", () => {
    const scoped = createSearchIndex(snapshot, { group: "people" });
    expect(search(scoped, "rollback").map((h) => h.ref)).toEqual([
      "people/dana",
    ]);
  });

  test("a serialized index comes back ranking identically", () => {
    const restored = createSearchIndex(snapshot, { from: index.serialize() });
    const ranking = (i: typeof index) =>
      i.rank("kubernetes").map((r) => [r.note.ref, r.score]);
    expect(ranking(restored)).toEqual(ranking(index));
  });

  test("a serialized index for other notes is rebuilt, not trusted", () => {
    const other = createSearchIndex(
      memorySource({ notes: NOTES.slice(0, 1) }).snapshot(),
    ).serialize();
    const rebuilt = createSearchIndex(snapshot, { from: other });
    expect(rebuilt.serialize().refs).toEqual(NOTES.map((n) => n.ref));
  });
});

describe("Level 4: read", () => {
  test("returns the note behind a ref", () => {
    expect(read(snapshot, "people/dana").title).toBe("Dana");
  });

  test("throws for an unknown ref", () => {
    expect(() => read(snapshot, "nope")).toThrow("Note not found: nope");
  });
});

describe("memory source revisions", () => {
  test("equal input, equal revision", () => {
    expect(memorySource({ notes: NOTES }).snapshot().revision).toBe(
      memorySource({ notes: NOTES }).snapshot().revision,
    );
  });

  test("any edit changes the revision", () => {
    const edited = NOTES.map((n, i) =>
      i === 0 ? { ...n, text: `${n.text}!` } : n,
    );
    expect(memorySource({ notes: edited }).snapshot().revision).not.toBe(
      memorySource({ notes: NOTES }).snapshot().revision,
    );
  });
});
