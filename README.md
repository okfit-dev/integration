# okfit-dev/integration

OKF projects in known states, to try okfit on and to test it with. `main` is the landing page and holds the comparison tool. Each project is a branch of its own, named `world/<name>`, with nothing in it but the project.

## Projects on branches

| Branch | What it is |
| --- | --- |
| [`world/broken`](https://github.com/okfit-dev/integration/tree/world/broken) | A project that is wrong on purpose: six bundles, one kind of problem each. Its README says what is wrong where. |
| [`world/city-guide`](https://github.com/okfit-dev/integration/tree/world/city-guide) | A guide to a town, written with the [`@okfit/city-guides`](https://www.npmjs.com/package/@okfit/city-guides) plugin. It has no `package.json`: okfit downloads the plugin. |
| [`world/city-visitor`](https://github.com/okfit-dev/integration/tree/world/city-visitor) | The plan of a trip. It mounts the two guides that the same package carries, from `node_modules`, and links to their pages. |

To try one:

```bash
git clone --branch world/broken --single-branch https://github.com/okfit-dev/integration.git broken
cd broken
npx @okfit/cli validate
```

The two city projects need one step first, which their READMEs give.

## Comparing okfit with its recorded reports

A *world* is one of these branches, or another repository, at a fixed commit. [`worlds/`](worlds/README.md) says what to run on each and holds the reports that a released okfit gave. One command runs another okfit and shows every difference:

```bash
pnpm worlds check                              # the released versions the reports came from
pnpm worlds check --cli 0.27.0 --mcp 0.21.0    # other released versions
pnpm worlds check --checkout ../okfit          # the programs built in an okfit checkout
```

## Development

```bash
pnpm install
pnpm test
pnpm run typecheck
pnpm run lint
pnpm run lint:md
```

The Savvy Web bot checks pull requests and commits on `main`. It dispatches
[`silk.yml`](.github/workflows/silk.yml), which runs the bot's plan with
[savvy-web/silk](https://github.com/savvy-web/silk) and reports each check back. Commits are
conventional and signed off ([DCO](DCO)). See [CONTRIBUTING.md](CONTRIBUTING.md).
