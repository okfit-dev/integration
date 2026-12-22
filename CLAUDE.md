# CLAUDE.md

okfit-dev's integration worlds: one `world/<name>` branch per world, each a bundle set plus the report okfit must produce. `main` documents the layout.

- The knowledge bundle is `okf/`; start at `okf/index.md`. Run okfit as `pnpm exec okfit`.
- The Savvy Web bot plans the checks and dispatches `.github/workflows/silk.yml`, which runs `savvy-web/silk@dev`
  (unreleased). The plan comes from the bot's recipe, not from this repository.
- Commits are conventional and DCO signed off; never commit on `main`.
- Lint with `pnpm run lint` and `pnpm run lint:md`.
