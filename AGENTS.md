# napkin

Local-first progressive-disclosure engine for markdown knowledge vaults: `@shiftlabs/napkin-engine` (the engine, no filesystem) and `@shiftlabs/napkin` (napkin: the CLI and `Napkin` library over vaults on disk, built on the engine). Operates directly on markdown files; notes stay Obsidian-compatible (frontmatter, wikilinks) without napkin emulating Obsidian. Designed as a memory system for AI agents.

## Commands

A Bun workspace; packages live in `packages/`. From the repo root:

```bash
bun install
bun run build                # engine first: napkin resolves @shiftlabs/napkin-engine through its built types
bun run typecheck            # sources and tests, every package
bun run test
bun run check                # Biome lint + format
```

Inside `packages/napkin`: `bun run dev -- <command>` runs the CLI from source.

## Architecture

`packages/napkin-engine/src/` — the engine; imports no `node:` builtin (a test enforces it):

- `types.ts` — Ref, Note, Group, Snapshot, Source
- `map.ts` — Level 2: per-group keyword selection, probed against search
- `search.ts` — Level 3: ranking (BM25 + backlinks + recency), serializable index
- `levels.ts` — Level 1 (`about`) and Level 4 (`read`)
- `tokenizer.ts`, `markdown.ts`, `frontmatter.ts` — text parsing the map reads with
- `memory.ts` — `memorySource()`, a Source with no disk

`packages/napkin/src/` — napkin:

- `src/main.ts` — Commander entry point, global --json/--quiet/--vault/--copy flags
- `src/commands/` — One file per command group
- `src/utils/file-source.ts` — FileSource: vault → Snapshot (NAPKIN.md, `_about.md`, templates folder, wikilinks)
- `src/core/overview.ts`, `src/core/search.ts` — config + caches + FileSource + the engine
- `src/templates/` — Vault template definitions (coding, personal, research, company, product)
- `src/utils/output.ts` — Chalk output helpers, triple output (json/quiet/human)
- `src/utils/exit-codes.ts` — Standardized exit codes
- `src/utils/vault.ts` — `openVault(root)` (root is root, `.napkin/` inside it) and `cliRoot` (the CLI's nearest-`.napkin/` lookup)
- `src/utils/vault-internals.ts` — Owner of napkin-internal file names (`.napkin/`, config, caches)
- `src/utils/ignore.ts` — The content filter every walker asks: `DEFAULT_IGNORE` + the config's `ignore` patterns (gitignore syntax)
- `src/utils/files.ts` — File listing, resolution (wikilink-style name or exact path)
- `src/utils/frontmatter.ts` — set/remove frontmatter properties (parsing is the engine's)
- `src/utils/config.ts` — Unified config (load/save/update)
- `src/utils/fingerprint.ts` — Whole-vault mtime fingerprint (keys both caches)
- `src/utils/search-cache.ts` — Search index cache
- `src/utils/overview-cache.ts` — Overview result cache (fingerprint + options key)
- `skills/` — Agent skills shipped in the npm package: `distill` (conversation → vault notes) and `tend` (periodic vault upkeep)

## Vault Structure

The vault is the root you point at. Notes live under it; `<root>/.napkin/` holds config and caches:

```
root/
  .napkin/                  # napkin config + caches
    config.json             # Unified config
    search-cache.json       # Auto-managed, safe to delete
    overview-cache.json     # Auto-managed, safe to delete
  NAPKIN.md                 # The vault's about (L1)
  decisions/                # Template-defined dirs
  architecture/
  Templates/                # Note templates
```

## Key Patterns

- **Output triple**: Every command supports `--json`, `--quiet`, and human-readable output
- **Root is root**: `new Napkin(root)` takes the root as given, no walking up and no layouts; only the CLI, without `--vault`, looks up from cwd for the nearest `.napkin/` (as git finds `.git/`)
- **`.napkin/` holds config + caches**: `config.json` and the auto-managed search/overview caches; never content
- **One content filter**: `ignoreFilter(vault)` decides what is not content for listing, the map, search, resolution, the fingerprint and size; core functions take the `VaultInfo`, never a bare path, so none can bypass it
- **Fingerprint caching**: search and overview cache their results keyed by vault file mtimes — any file change invalidates; caches are safe to delete
- **Search engine**: `@shift-labs/ferrosearch`, used by the engine — native, MiniSearch-compatible (index format included); `minisearch` remains a devDependency of napkin as the cache-migration test oracle
- **File resolution**: positional `<file>` or `--file` resolves by name (like wikilinks), `--path` requires exact path from vault root
- **No Obsidian dependency**: Pure file-system operations on markdown files
- **Progressive disclosure**: About → Map → Search → Read (L1-L4)
- **NAPKIN.md**: the vault's about (L1), rendered at top of overview
- **Templates**: `napkin init --template <name>` scaffolds vault structure + note templates

## Progressive Disclosure

| Level | Name | napkin | What it does |
|-------|------|-----------|-------------|
| L1 | About | `NAPKIN.md` | Always-loaded context (rendered in overview) |
| L2 | Map | `napkin overview` | One row per folder with search-validated keywords |
| L3 | Search | `napkin search <query>` | BM25 + backlinks + recency ranked results with snippets |
| L4 | Read | `napkin read <file>` | Full file content |

## Adding a New Command

In `packages/napkin`:

1. Create `src/commands/<name>.ts`
2. Export an async function with `(args, options: OutputOptions)` signature
3. Import and register in `src/main.ts` as a Commander subcommand
4. Use the `output()` helper for triple output
5. Add tests in `src/commands/<name>.test.ts`
