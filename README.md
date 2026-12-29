# City guide

A guide to Tarn Hollow, a lake town, written with the [`@okfit/city-guides`](https://www.npmjs.com/package/@okfit/city-guides) plugin. The town is invented. The project has no `package.json`: okfit downloads the plugin into its own cache.

```bash
npx @okfit/cli plugins install
npx @okfit/cli validate
```

The plugin defines what a restaurant, a sight and a hotel page hold. [`okfit.toml`](okfit.toml) declares the plugin and lists the neighbourhoods of the town. The guide is in `tarn-hollow/`.

One page is unfinished on purpose. `restaurants/the-late-ember.md` names a neighbourhood that is not on the list, and its Description is empty. `validate` reports both. Do not fix them: a check in [okfit-dev/integration](https://github.com/okfit-dev/integration) compares what okfit reports here with what it expects.

To add a page of your own:

```bash
npx @okfit/cli new Restaurant --set title="The Bell" --set description="A pub by the lake." --set neighbourhood=lakeside --set price-range=budget --set cuisine=grill
```
