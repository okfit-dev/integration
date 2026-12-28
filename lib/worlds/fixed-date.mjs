// Loaded into the MCP server with `node --import`: it has no setting for the time, and what is stale depends on it.
const now = Date.parse(process.env.OKFIT_NOW ?? "");
if (Number.isNaN(now)) throw new Error("OKFIT_NOW must be an instant");
const RealDate = Date;
globalThis.Date = class extends RealDate {
	constructor(...args) {
		super(...(args.length === 0 ? [now] : args));
	}
	static now() {
		return now;
	}
};
