import { describe, expect, it, vi } from "vitest";
import { compareGscRows, fetchGscAnalysis, inspectGscUrl } from "./gsc.mjs";

describe("Search Console page/query evidence", () => {
	it("fetches actual joint rows and equal preceding periods, retaining truncation and missing days", async () => {
		const requests: Record<string, unknown>[] = [];
		const api = vi.fn<typeof fetch>(async (_url, init) => {
			if (!init?.body)
				return Response.json({ siteEntry: [{ siteUrl: "https://example.com/", permissionLevel: "siteOwner" }] });
			const input = JSON.parse(String(init.body));
			requests.push(input);
			const dimensions: string[] = input.dimensions ?? [];
			return Response.json({
				rows:
					dimensions.join() === "query,page"
						? [{ keys: ["query", "https://example.com/a"], clicks: 4, impressions: 200, ctr: 0.02, position: 8 }]
						: [],
			});
		});
		const result = await fetchGscAnalysis({
			token: "secret",
			siteUrl: "https://example.com/",
			startDate: "2026-10-01",
			endDate: "2026-10-28",
			maxRows: 1,
			fetchImpl: api,
		});
		expect(result.analysis.previous.startDate).toBe("2026-09-03");
		expect(result.analysis.previous.endDate).toBe("2026-09-30");
		expect(result.analysis.current.queryPages.rows[0].keys).toEqual(["query", "https://example.com/a"]);
		expect(result.analysis.current.queryPages.limitReached).toBe(true);
		expect(result.analysis.current.daily.rows).toEqual([]);
		expect(requests.some((r) => JSON.stringify(r.dimensions) === '["date","page"]')).toBe(true);
		expect(JSON.stringify(result)).not.toContain("secret");
	});
	it("rejects invalid budgets before network access", async () => {
		const api = vi.fn<typeof fetch>();
		await expect(
			fetchGscAnalysis({
				token: "x",
				siteUrl: "x",
				startDate: "2026-10-01",
				endDate: "2026-10-28",
				maxRows: 0,
				fetchImpl: api,
			}),
		).rejects.toThrow("budget");
		expect(api).not.toHaveBeenCalled();
	});
});

it("rejects corrupt metrics and strips unrequested provider fields", async () => {
	const make =
		(invalid: boolean): typeof fetch =>
		async (_url, init) => {
			if (!init?.body)
				return Response.json({ siteEntry: [{ siteUrl: "https://example.com/", permissionLevel: "siteOwner" }] });
			const body = JSON.parse(String(init.body));
			if (body.dimensions?.join() !== "query,page") return Response.json({ rows: [] });
			return Response.json({
				rows: [
					{
						keys: ["api", "https://example.com/a"],
						clicks: invalid ? "bad" : 1,
						impressions: 100,
						ctr: 0.01,
						position: 3,
						unrequested: "private",
					},
				],
			});
		};
	const args = {
		token: "x",
		siteUrl: "https://example.com/",
		startDate: "2026-10-01",
		endDate: "2026-10-28",
		maxRows: 1,
	};
	await expect(fetchGscAnalysis({ ...args, fetchImpl: make(true) })).rejects.toThrow("metrics");
	expect(JSON.stringify(await fetchGscAnalysis({ ...args, fetchImpl: make(false) }))).not.toContain("private");
});

describe("Search Console country comparison and URL inspection", () => {
	it("fetches countries in analysis and compares periods without inventing zero for missing keys", async () => {
		const api = vi.fn<typeof fetch>(async (_url, init) => {
			if (!init?.body)
				return Response.json({ siteEntry: [{ siteUrl: "https://example.com/", permissionLevel: "siteOwner" }] });
			const body = JSON.parse(String(init.body));
			if (body.dimensions?.join() === "country") {
				return Response.json({
					rows:
						body.startDate === "2026-10-01"
							? [{ keys: ["usa"], clicks: 50, impressions: 1000, ctr: 0.05, position: 8.2 }]
							: [{ keys: ["usa"], clicks: 20, impressions: 500, ctr: 0.04, position: 12.0 }],
				});
			}
			return Response.json({ rows: [] });
		});

		const result = await fetchGscAnalysis({
			token: "secret",
			siteUrl: "https://example.com/",
			startDate: "2026-10-01",
			endDate: "2026-10-28",
			maxRows: 5,
			fetchImpl: api,
		});

		expect(result.analysis.current.countries?.rows[0]).toMatchObject({ keys: ["usa"], clicks: 50 });
		const compared = compareGscRows(result.analysis.current.countries?.rows ?? [], [
			...(result.analysis.previous.countries?.rows ?? []),
			{ keys: ["jpn"], clicks: 10, impressions: 100, ctr: 0.1, position: 9 },
		]);
		expect(compared.find((r) => r.key === "usa")).toMatchObject({
			clicksDelta: 30,
			impressionsDelta: 500,
			positionDelta: -3.8,
		});
		expect(compared.find((r) => r.key === "jpn")).toMatchObject({ current: null, clicksDelta: null });
	});

	it("inspects a single URL via URL Inspection API without leaking credentials", async () => {
		const api = vi.fn<typeof fetch>(async () =>
			Response.json({
				inspectionResult: {
					indexStatusResult: {
						verdict: "PASS",
						coverageState: "Submitted and indexed",
						robotsTxtState: "ALLOWED",
						indexingState: "INDEXING_ALLOWED",
						pageFetchState: "SUCCESSFUL",
						lastCrawlTime: "2026-11-29T06:00:00Z",
						googleCanonical: "https://example.com/",
						userCanonical: "https://example.com/",
						crawledAs: "MOBILE",
					},
				},
			}),
		);
		const inspected = await inspectGscUrl({
			token: "secret-gsc-token",
			siteUrl: "sc-domain:example.com",
			inspectionUrl: "https://example.com/",
			fetchImpl: api,
		});
		expect(inspected).toMatchObject({
			verdict: "PASS",
			coverageState: "Submitted and indexed",
			robotsTxtState: "ALLOWED",
		});
		expect(JSON.stringify(inspected)).not.toContain("secret-gsc-token");
	});
});
