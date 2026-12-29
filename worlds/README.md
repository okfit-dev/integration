# Worlds

Each directory here is a world: `world.json` says which project to check out and what to run on it, and `expected/` holds the reports. The project itself is somewhere else, on a `world/<name>` branch of this repository or in another repository.

| World | Project | What it covers |
| --- | --- | --- |
| `broken` | `world/broken` in this repository | Most of the codes okfit can report, six bundles in one project, and the fixes and rewrites it makes |
| `city-guide` | `world/city-guide` in this repository | A plugin that `okfit plugins install` downloads: before it is there, after, and what its types and profile give |
| `city-visitor` | `world/city-visitor` in this repository | A plugin and two mounted bundles in `node_modules`, and links into them |
| `okfit-repo` | `okfit-dev/okfit` | A large bundle with a long history, verified and drifted concepts, and published pages |

## What is compared

- **`setup`** are commands that run first, one after another. They may fill okfit's cache, which every later command shares, and must not change the project. They are compared as `reads` are.
- **`reads`** are commands that must not change the project. The exit code, the output and the error output are compared.
- **`writes`** each run in a copy of their own. The changes they make to the files are compared too.
- **`tools`** are calls of the MCP server's tools. Its lists of tools, resources and prompts are always compared.

Every program runs at the time in `now`, with an empty home directory, its own git configuration and none of your environment but `PATH`. Only the project's path and the values of the version fields are set aside. A new, missing or renamed field is a difference.

With `"packages": true` the project's own npm packages are installed first, from its `package-lock.json` and without their scripts. That and `okfit plugins install` need the network.

Betterleaks is not installed, so secrets are not checked. A recipe that asks for a command only a person may run, such as `okfit verify`, is refused.

## Changing the expected reports

`baseline.json` names the released versions the reports come from. After an okfit release that changes a report on purpose, set the new versions there, run `pnpm worlds record` and review the difference in the pull request. Never record to make a failing check pass.

## Adding a world

1. Put the project on a branch with no shared history: `git switch --orphan world/<name>`. Give it a README. If its pages have dates that okfit compares with the history, commit it with the same date.
2. Add `worlds/<name>/world.json` with the full hash of the commit.
3. Run `pnpm worlds record <name>`, then `pnpm worlds check <name>`.
4. Add it to the tables here and in the [README](../README.md).
