# napkin

🧻 Knowledge system for agents. Local-first, file-based, progressively disclosed.

This repository is a Bun workspace:

| Package | npm | What it is |
|---|---|---|
| [`packages/napkin`](packages/napkin) | [`@shiftlabs/napkin`](https://www.npmjs.com/package/@shiftlabs/napkin) | napkin KB: markdown vaults on the filesystem, the SDK (`new Napkin(path)`) and the `napkin` CLI |

Usage, the SDK and the CLI reference are in [`packages/napkin/README.md`](packages/napkin/README.md).
Benchmarks are in [`bench/`](bench/README.md); design notes are in [`docs/`](docs).

## Development

```bash
bun install
bun run check       # Biome lint + format, every package
bun run typecheck
bun run test
bun run build
```

## Releasing

All packages share one version. Push a `vX.Y.Z` tag whose version matches every
`packages/*/package.json`; `release.yml` verifies that, tests, publishes to npm
and creates the GitHub release.

## License

MIT
