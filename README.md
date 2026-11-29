# napkin

🧻 Knowledge for agents, disclosed progressively.

An agent should not read a whole knowledge base to answer one question, and it
cannot search well for something it does not know exists. napkin gives it the
middle path: first what the knowledge base is, then a map of what is in it,
then ranked search, then the one note it needs. Each step costs a little and
tells the agent where to look next.

```
 L1  About    what this knowledge is and how to use it    NAPKIN.md, read in full
 L2  Map      one row per folder: what it holds, the      napkin overview
              words that find it, how many notes
 L3  Search   ranked notes with matching lines            napkin search <query>
 L4  Read     one note, in full                           napkin read <note>
```

The map is the part that does the work. Each folder row lists *handles*:
words picked from its notes and kept only when a search for them actually
returns those notes. An agent that reads the map knows which words will work
before it searches.

## Try it

```bash
npm install -g @shiftlabs/napkin

napkin init --template coding      # .napkin/, NAPKIN.md, decisions/, guides/, …
napkin overview
```

On a small vault (two decisions, two guides), run from inside `guides/`:

```
$ napkin overview
WORKFLOW: overview (you are here) → search <query> → read <file>

CONTEXT
# Acme payments

Ledger and payouts service. Decisions live in decisions/, runbooks in guides/.

decisions/
  about: Architecture Decision Records (ADRs). One file per decision.
  keywords: outbox, postgres
  notes: 2
guides/
  about: How-tos, setup instructions, onboarding docs, and troubleshooting.
  keywords: deploy, rollback
  notes: 2

$ napkin search outbox
decisions/outbox.md (links: 0, modified: 0m ago)
  1: # Adopt a transactional outbox
  5: Write outbox rows in the ledger transaction and relay them to Kafka.
guides/rollback.md (links: 1, modified: 0m ago)
  2: Revert the release tag and replay the outbox from the last checkpoint.
```

`napkin read outbox` then prints the note.

Every command takes `--json`. Writing (`create`, `append`, `prepend`, `move`,
`rename`, `delete`), tags, properties, links and templates are covered too:
see the [CLI reference](packages/napkin/README.md).

## A vault is a folder

Point napkin at a directory, and that directory is the vault. Every markdown
file under it is a note unless the vault's ignore list says otherwise, and
`.napkin/` inside it holds napkin's config and caches.

```
acme-kb/                 ← the root: new Napkin("acme-kb"), napkin --vault acme-kb
├── .napkin/             ← config.json + caches; never content, never listed
├── NAPKIN.md            ← L1: the vault's about
├── decisions/
│   ├── _about.md        ← this folder's line on the map
│   ├── postgres.md
│   └── outbox.md
├── guides/
│   ├── deploy.md        ← its [[rollback]] resolves by note name
│   └── rollback.md
└── Templates/           ← note shapes: searchable, kept off the map
```

Hidden entries and dependency folders (`node_modules/`, `venv/`, …) are
ignored by default, and a vault adds its own exclusions, or re-includes a
default with `!`, through `ignore` patterns in gitignore syntax
([configuration](docs/configuration.md#ignore)).

The notes stay plain markdown, with frontmatter, `#tags` and `[[wikilinks]]`,
so the folder still opens in Obsidian or any editor. Without `--vault`, the CLI
works on the nearest directory at or above the current one that holds
`.napkin/`, the way git finds `.git/`. The library never looks anywhere but
the root it is given.

## Two packages

```
                 ┌──────────────────────────────┐
  agents, CLI ──▶│  @shiftlabs/napkin           │  napkin: the CLI and library
  your app    ──▶│  Napkin class · napkin CLI   │  over a folder: conventions,
                 │  FileSource · caches         │  authoring, caches
                 └──────────────┬───────────────┘
                                │ exact version pin
                                ▼
                 ┌──────────────────────────────┐
  your source ──▶│  @shiftlabs/napkin-engine    │  the napkin engine
                 │  about · map · search · read │  no filesystem, no node:
                 └──────────────────────────────┘
```

| Package | What it is |
|---|---|
| [`@shiftlabs/napkin`](packages/napkin) | napkin: the `napkin` CLI and the `Napkin` library over markdown vaults on disk, with authoring, vault templates and mtime-keyed caches. Most people want this one. |
| [`@shiftlabs/napkin-engine`](packages/napkin-engine) | The progressive-disclosure engine on its own. It reads a `Snapshot` (notes, the groups they sit in, an about) from any `Source` and never asks where the notes came from. |

### From code, over a folder

```typescript
import { Napkin } from "@shiftlabs/napkin";

const kb = new Napkin("/path/to/acme-kb");

kb.overview();          // L1 + L2: { context, overview: [{ path, about, keywords, notes, … }] }
kb.search("outbox");    // L3: [{ file, score, links, modified, snippets }]
kb.read("outbox");      // L4: { path, content }
```

Settings normally come from `.napkin/config.json`. A caller that owns them in
code passes them instead, and the file is then never read:
`new Napkin(root, { config })`. See [configuration](docs/configuration.md).

### From code, over anything

The engine runs the same four levels over notes from anywhere: a database, an
API, a bundle shipped with your app. Build a `Source`, or hand notes to
`memorySource`:

```typescript
import {
  about, createSearchIndex, map, memorySource, read, search,
} from "@shiftlabs/napkin-engine";

const snapshot = memorySource({
  about: "Support playbooks for the Acme helpdesk.",
  groups: [{ path: "billing", about: "Refunds, invoices and chargebacks." }],
  notes: [
    { ref: "kb/refunds", group: "billing", title: "Refunds",
      text: "Refunds over $500 need a team lead. Chargebacks go to finance." },
    { ref: "kb/invoices", group: "billing", title: "Invoices",
      text: "Invoices are issued on the 1st. Resend from the billing portal." },
  ],
}).snapshot();

const index = createSearchIndex(snapshot);

about(snapshot);                        // "Support playbooks for the Acme helpdesk."
map(snapshot, {}, index).rows;          // [{ group: "billing", keywords: ["refunds", "invoices"], … }]
search(index, "chargeback");            // [{ ref: "kb/refunds", snippets: [{ line: 1, … }] }]
read(snapshot, "kb/refunds");           // the note
```

A file on disk is one kind of source. `FileSource`, which napkin is built
on, is about a hundred lines, and a vault answers the same through files or
memory (a test holds it to that).

## How it fits together

```
 napkin <command>                       new Napkin(root)
        │                                      │
        ▼                                      │
 commands/  flags, --json, exit codes          │
        │                                      │
        └──────────────▶ Napkin ◀──────────────┘
                           │
                           ▼
 core/      overview · search · read/write · tags · links · templates
                           │
                           ▼
 FileSource  folder → Snapshot          caches in .napkin/, keyed by file mtimes
   NAPKIN.md   → about                    overview-cache.json  (the whole L1+L2 result)
   _about.md   → its folder's about       search-cache.json    (the serialized index)
   Templates/  → role "template"
   [[links]]   → resolved refs
                           │
                           ▼
 napkin-engine  about · map (picks handles, probes them with search) · search · read
```

- **Search** is BM25 over titles and text ([ferrosearch](https://www.npmjs.com/package/@shift-labs/ferrosearch)),
  boosted by backlinks (log-damped, so a hub does not win every query) and recency.
- **The map** picks each note's handles from its title and its distinctive terms,
  subtracts vocabulary common across the whole vault, strips converted-document
  noise (IDs, hashes, HTML), rolls up many look-alike sibling folders into one
  row, and keeps a handle only if searching for it finds the note. Details:
  [overview keyword extraction](docs/overview-keyword-extraction.md).
- **Caches** are keyed by every note's path and mtime, so any edit invalidates
  them; both are safe to delete.

## Agent skills

The npm package ships two skills for agents that write to a vault:

- [`distill`](packages/napkin/skills/distill/SKILL.md) turns what a conversation
  established into vault notes.
- [`tend`](packages/napkin/skills/tend/SKILL.md) is periodic upkeep: broken
  links, orphans, duplicates and tag sprawl, a few fixes per run.

## Repository

```
napkin/
├── packages/
│   ├── napkin-engine/   @shiftlabs/napkin-engine
│   └── napkin/          @shiftlabs/napkin  (src/, skills/, templates)
├── docs/                configuration, overview keyword extraction
├── bench/               overview exposure benchmark
└── .github/workflows/   ci.yml, release.yml
```

A Bun workspace with one lockfile:

```bash
bun install
bun run build       # the engine first: napkin resolves its built types
bun run typecheck   # sources and tests, every package
bun run test
bun run check       # Biome lint + format
```

Inside `packages/napkin`, `bun run dev -- <command>` runs the CLI from source.

### Releasing

Both packages share one version, and napkin pins the engine to exactly that
version. Push a `vX.Y.Z` tag that matches every `packages/*/package.json`;
`release.yml` tests, verifies the versions and the pin, publishes the engine,
waits until npm serves it, publishes napkin, and creates the GitHub release.

## License

MIT
