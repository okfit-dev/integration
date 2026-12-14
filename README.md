# okfit-dev/integration

End-to-end worlds that pin okfit's behavior. Each world is a `world/<name>` branch with a bundle set and the report okfit is expected to produce on it; see [`worlds/README.md`](worlds/README.md). No worlds exist yet.

## Development

```bash
pnpm install
pnpm run lint
pnpm run lint:md
```

Pull requests are checked by [`silk.yml`](.github/workflows/silk.yml), which runs
[savvy-web/silk-action](https://github.com/savvy-web/silk-action) with an inline plan. Commits are
conventional and signed off ([DCO](DCO)). See [CONTRIBUTING.md](CONTRIBUTING.md).
