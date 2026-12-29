# City visitor

The plan of a trip to two invented cities. It reads the guides that the [`@okfit/city-guides`](https://www.npmjs.com/package/@okfit/city-guides) package carries, and links to their pages.

```bash
npm ci
npx @okfit/cli validate
npx @okfit/cli query list --type Restaurant
```

The project's own pages are in `trip/`. [`okfit.toml`](okfit.toml) mounts both guides from `node_modules`, read-only. It also declares the plugin the guides are written with, because okfit runs a mounted bundle's plugin only when the project declares it too. A link such as `port-ellery:hotels/the-ropewalk.md` goes to a page of a guide.

One link is wrong on purpose: `trip/days/sunday.md` names a page the guide does not have, and `validate` reports it. Do not fix it: a check in [okfit-dev/integration](https://github.com/okfit-dev/integration) compares what okfit reports here with what it expects.
