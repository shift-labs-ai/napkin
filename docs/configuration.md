# Configuration

napkin uses a single config file at `.napkin/config.json`. CLI flags override config values.

## Commands

```bash
napkin config show                        # Show full config
napkin config get --key search.limit      # Get a specific value
napkin config set --key search.limit --value 50
```

## Reference

### overview

| Key | Default | Description |
|-----|---------|-------------|
| `overview.depth` | `3` | Max folder depth in vault map |
| `overview.keywords` | `0` | Max keywords per folder (`0` = quality-governed, no cap) |
| `overview.collapse` | `true` | Roll up numerous, lexically similar sibling folders into one row |

### search

| Key | Default | Description |
|-----|---------|-------------|
| `search.limit` | `30` | Max results returned |
| `search.snippetLines` | `0` | Context lines around matches. 0 = match-only |

### templates

| Key | Default | Description |
|-----|---------|-------------|
| `templates.folder` | `"Templates"` | Folder for note templates |

### ignore

| Key | Default | Description |
|-----|---------|-------------|
| `ignore` | `[]` | What under the root is not content, in gitignore syntax |

Every vault first ignores `DEFAULT_IGNORE`: hidden entries (`.*`, which
covers `.git`, `.obsidian`, `.trash`, `.venv`, …) and dependency folders
(`node_modules/`, `bower_components/`, `jspm_packages/`, `__pycache__/`,
`venv/`, `site-packages/`, `*.egg-info/`). The vault's `ignore` list applies
after it, so it adds patterns and can re-include a default with `!`:

```json
{ "ignore": ["/build/", "drafts/", "*.private.md", "!.github/"] }
```

`drafts/` matches at any depth; `/build/` only at the root. Ignored files are
not notes anywhere: listing, the map, search, resolution by name and vault
size all skip them. `.napkin/` is always ignored.

### distill

| Key | Default | Description |
|-----|---------|-------------|
| `distill.enabled` | `false` | Enable auto-distill after conversations |
| `distill.intervalMinutes` | `60` | Min interval between distill runs |
| `distill.model.provider` | `"anthropic"` | Model provider |
| `distill.model.id` | `"claude-sonnet-4-6"` | Model ID |
| `distill.templates` | `[]` | Note templates to use during distill |

## Precedence

CLI flags > `config.json` > hardcoded defaults

For a `Napkin` instance built with `new Napkin(root, { config })`, the injected
config replaces `config.json` outright:

per-call options > injected config

Nothing on that instance reads the file — not the templates folder, not the
search limit — and `configSet` throws rather than writing a file the
instance would ignore. This is for callers that own their tuning in code and
need it to stay that way: a stored value cannot win on some path they did not
think to check. See the Library section of the napkin README.

## File location

```
root/
  .napkin/
    config.json            # This file
    search-cache.json      # Search index cache (auto-managed)
    overview-cache.json    # Overview result cache (auto-managed)
```

The cache files are keyed by a fingerprint of vault file mtimes and rebuild
automatically; they are safe to delete at any time.

`config.json` is written with the defaults when a vault is first opened or
initialized, unless the configuration is injected in code. If the file is
missing or unreadable, the defaults apply.
