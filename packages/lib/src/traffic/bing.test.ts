import { describe, expect, it, vi } from "vitest";
import { fetchBingWebmaster, parseBingDate } from "./bing.mjs";

describe("Bing Webmaster read-only evidence", () => {
	it("parses Microsoft JSON dates and computes 7-day comparisons, crawl stats and top rows", async () => {
		expect(parseBingDate("/Date(1795824000000)/")).toBe("2026-11-28");
		expect(parseBingDate("2026-11-28T00:00:00Z")).toBe("2026-11-28");

		const api = vi.fn<typeof fetch>(async (url) => {
			const href = String(url);
			if (href.includes("GetRankAndTrafficStats")) {
				return Response.json({
					d: [
						{ Date: "2026-11-15", Clicks: 10, Impressions: 100 },
						{ Date: "2026-11-20", Clicks: 15, Impressions: 200 },
						{ Date: "2026-11-22", Clicks: 20, Impressions: 300 },
						{ Date: "2026-11-28", Clicks: 30, Impressions: 500 },
					],
				});
			}
			if (href.includes("GetQueryStats")) {
				return Response.json({
					d: [
						{ Query: "ai gateway", Clicks: 12, Impressions: 120, AvgImpressionPosition: 4 },
						{ Query: "ai gateway", Clicks: 8, Impressions: 80, AvgImpressionPosition: 6 },
					],
				});
			}
			if (href.includes("GetPageStats")) {
				return Response.json({
					d: [{ Query: "https://example.com/pricing", Clicks: 25, Impressions: 400, AvgImpressionPosition: 5 }],
				});
			}
			if (href.includes("GetCrawlStats")) {
				return Response.json({
					d: [
						{
							Date: "2026-11-28",
							CrawledPages: 120,
							CrawlErrors: 3,
							InIndex: 95,
							InLinks: 40,
							BlockedByRobotsTxt: 1,
							Code4xx: 2,
							Code5xx: 1,
							Code301: 4,
						},
					],
				});
			}
			if (href.includes("GetUrlSubmissionQuota")) {
				return Response.json({ d: { DailyQuota: 100, MonthlyQuota: 200 } });
			}
			return new Response("Not found", { status: 404 });
		});

		const summary = await fetchBingWebmaster({
			apiKey: "bing-secret-key",
			siteUrl: "example.com",
			fetchImpl: api,
		});

		expect(summary.siteUrl).toBe("https://example.com/");
		expect(summary.cur7d).toMatchObject({ from: "2026-11-22", to: "2026-11-28", clicks: 50, impressions: 800 });
		expect(summary.prev7d).toMatchObject({ from: "2026-11-15", to: "2026-11-21", clicks: 25, impressions: 300 });
		expect(summary.queries[0]).toMatchObject({ key: "ai gateway", clicks: 20, impressions: 200, ctr: 0.1 });
		expect(summary.pages[0]).toMatchObject({ key: "https://example.com/pricing", clicks: 25 });
		expect(summary.latestCrawl).toMatchObject({ inIndex: 95, code4xx: 2, code5xx: 1 });
		expect(summary.quota).toEqual({ dailyQuota: 100, monthlyQuota: 200 });
		expect(JSON.stringify(summary)).not.toContain("bing-secret-key");
	});

	it("redacts API keys on HTTP failures", async () => {
		const api = vi.fn<typeof fetch>(async () => new Response("bing-secret-key denied", { status: 401 }));
		let message = "";
		try {
			await fetchBingWebmaster({ apiKey: "bing-secret-key", siteUrl: "https://example.com/", fetchImpl: api });
		} catch (error) {
			message = error instanceof Error ? error.message : "";
		}
		expect(message).toContain("HTTP 401");
		expect(message).not.toContain("bing-secret-key");
	});

	it("returns prev7d as null when no prior 7-day rows exist instead of fabricating zero", async () => {
		const api = vi.fn<typeof fetch>(async (url) => {
			if (String(url).includes("GetRankAndTrafficStats")) {
				return Response.json({ d: [{ Date: "2026-11-28", Clicks: 12, Impressions: 100 }] });
			}
			return Response.json({ d: [] });
		});
		const summary = await fetchBingWebmaster({ apiKey: "k", siteUrl: "https://example.com/", fetchImpl: api });
		expect(summary.cur7d?.clicks).toBe(12);
		expect(summary.prev7d).toBeNull();
	});
});
