# CLAUDE.md

OKF projects in known states, one orphan branch `world/<name>` each, and the tool that compares okfit's reports on them with recorded ones. `main` is the landing page: `README.md` lists the branches, `worlds/` holds the recipes and expected reports, `lib/worlds/` the tool.

- The knowledge bundle is `okf/`; start at `okf/index.md`. Run okfit as `pnpm exec okfit`.
- The Savvy Web bot plans the checks and dispatches `.github/workflows/silk.yml`, which runs `savvy-web/silk@dev`
  (unreleased). The plan comes from the bot's recipe, not from this repository.
- Commits are conventional and DCO signed off; never commit on `main`.
- `pnpm worlds check` compares, `pnpm worlds record` rewrites `worlds/*/expected`. Never record to make a failing check pass, and never edit `expected/` by hand. How it works: `worlds/README.md`.
- The tool is plain Node with no dependencies and no `@effected` package: it must not share code with what it checks.
- Test the tool with `pnpm test` and `pnpm run typecheck`.
- Lint with `pnpm run lint` and `pnpm run lint:md`.
