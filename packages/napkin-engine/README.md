# @shiftlabs/napkin-engine

The progressive-disclosure engine behind [napkin](https://github.com/shift-labs-ai/napkin).
It reveals knowledge to an agent in four levels, over any source of notes:

| Level | Name | What the agent gets |
|---|---|---|
| L1 | **About** | What this knowledge is and how to use it, in full |
| L2 | **Map** | One row per group: its about, note count, and the words that find its notes |
| L3 | **Search** | Ranked hits (BM25 + backlinks + recency) with refs and snippets |
| L4 | **Read** | The full note behind a ref |

Each level hands the agent the key to the next: the map's keywords are probed
against the same index search uses, and every hit carries the ref that read takes.

The engine never touches a filesystem. A **Source** hands it a **Snapshot**;
where the notes live is the source's business.

```bash
npm install @shiftlabs/napkin-engine
```

## Usage

```typescript
import {
  about,
  createSearchIndex,
  map,
  memorySource,
  read,
  search,
} from "@shiftlabs/napkin-engine";

const source = memorySource({
  about: "# Team KB\nHow the team ships.",
  groups: [{ path: "guides", about: "How we deploy and roll back." }],
  notes: [
    {
      ref: "guides/deploy",
      group: "guides",
      title: "Deploy",
      text: "# Deploy\nRolling deploys. See [[Rollback]].",
      links: ["guides/rollback"],
    },
    {
      ref: "guides/rollback",
      group: "guides",
      title: "Rollback",
      text: "# Rollback\nReverting a bad release.",
    },
  ],
});

const snapshot = source.snapshot();
const index = createSearchIndex(snapshot);

about(snapshot);                       // L1
map(snapshot, {}, index).rows;         // L2
search(index, "rollback");             // L3
read(snapshot, "guides/rollback");     // L4
```

## The model

```typescript
interface Snapshot {
  revision: string;   // changes whenever anything changes; keys caches
  about?: string;     // Level 1
  groups: Group[];    // { path, about? }, "/" is the root
  notes: Note[];
}

interface Note {
  ref: string;        // unique within the snapshot
  group: string;
  title: string;      // boosted in search
  text: string;       // markdown, frontmatter included
  role?: "about" | "template"; // searchable, but kept off the map
  links?: string[];   // refs this note links to; feeds the backlink boost
  modified?: number;  // epoch ms; feeds the recency boost
}

interface Source {
  snapshot(): Snapshot;
}
```

Write a Source for anything: a database, an API, a catalog of tools. napkin's
own filesystem source (`FileSource` in `@shiftlabs/napkin`) maps folders to
groups, `NAPKIN.md` to the about and `_about.md` to group abouts.

## Caching

The engine holds no state. A search index serializes
(`index.serialize()`) and restores (`createSearchIndex(snapshot, { from })`);
key what you store by `snapshot.revision`. A serialized index that does not
cover exactly the snapshot's notes is rebuilt rather than trusted.

## License

MIT
