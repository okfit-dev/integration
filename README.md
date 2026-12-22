# okfit-dev/integration

End-to-end worlds that pin okfit's behavior. Each world is a `world/<name>` branch with a bundle set and the report okfit is expected to produce on it; see [`worlds/README.md`](worlds/README.md). No worlds exist yet.

## Development

```bash
pnpm install
pnpm run lint
pnpm run lint:md
```

The Savvy Web bot checks pull requests and commits on `main`. It dispatches
[`silk.yml`](.github/workflows/silk.yml), which runs the bot's plan with
[savvy-web/silk](https://github.com/savvy-web/silk) and reports each check back. Commits are
conventional and signed off ([DCO](DCO)). See [CONTRIBUTING.md](CONTRIBUTING.md).

A line for a check of the staging bot.
