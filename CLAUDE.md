# CLAUDE.md

okfit-dev's integration worlds: one `world/<name>` branch per world, each a bundle set plus the report okfit must produce. `main` documents the layout.

- The knowledge bundle is `okf/`; start at `okf/index.md`. Run okfit as `pnpm exec okfit`.
- Pull requests run `.github/workflows/silk.yml`: `savvy-web/silk-action@dev` (unreleased) with an inline plan.
  Keep the plan's operations in step with the checks described in CONTRIBUTING.md.
- Commits are conventional and DCO signed off; never commit on `main`.
- Lint with `pnpm run lint` and `pnpm run lint:md`.
