# napkin

🧻 Knowledge system for agents. Local-first, file-based, progressively disclosed.

This repository is a Bun workspace:

| Package | npm | What it is |
|---|---|---|
| [`packages/napkin-sdk`](packages/napkin-sdk) | [`@shiftlabs/napkin-sdk`](https://www.npmjs.com/package/@shiftlabs/napkin-sdk) | The progressive-disclosure engine: About, Map, Search and Read over any source of notes; no filesystem |
| [`packages/napkin`](packages/napkin) | [`@shiftlabs/napkin`](https://www.npmjs.com/package/@shiftlabs/napkin) | napkin KB: the engine over markdown vaults on the filesystem, with authoring, templates and the `napkin` CLI |

`@shiftlabs/napkin` depends on `@shiftlabs/napkin-sdk`; nothing depends the other way.
Build your own knowledge abstraction on the SDK, or use napkin KB as it is: usage and
the CLI reference are in [`packages/napkin/README.md`](packages/napkin/README.md).
Benchmarks are in [`bench/`](bench/README.md); design notes are in [`docs/`](docs).

## Development

```bash
bun install
bun run build       # the SDK first: napkin resolves its built types
bun run typecheck   # sources and tests, every package
bun run test
bun run check       # Biome lint + format, every package
```

## Releasing

All packages share one version. Push a `vX.Y.Z` tag whose version matches every
`packages/*/package.json`; `release.yml` verifies that, tests, publishes to npm
and creates the GitHub release.

## License

MIT
