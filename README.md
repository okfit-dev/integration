# Broken

An OKF project that is wrong on purpose, to show what okfit reports. Each directory below is a bundle with one kind of problem.

| Bundle | What is wrong in it |
| --- | --- |
| `conformance/` | Frontmatter, reserved files, links, footnotes, actors and supersession |
| `provenance/` | Dates that do not match the history, stale pages, unbound verifications, and resources that are gone |
| `publications/` | Published pages whose sources changed or do not exist |
| `shapes/` | Concepts that miss the sections their type requires |
| `style/` | Prose that departs from the `plain` style |
| `references/` | Named references to bundles that are not mounted or not declared |

`notes.md` is outside every bundle and breaks some Markdown rules.

Run `okfit validate` here to see the findings. Do not fix them: a check in [okfit-dev/integration](https://github.com/okfit-dev/integration) compares them with the reports it expects.
