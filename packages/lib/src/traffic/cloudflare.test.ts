import { describe, expect, it, vi } from "vitest";
import { CLOUDFLARE_BOTS, fetchCloudflareBots } from "./cloudflare.mjs";

function mockCloudflareZoneData(isCurrent: boolean) {
	const counts: Record<string, number> = {
		"OAI-SearchBot": isCurrent ? 120 : 80,
		Googlebot: isCurrent ? 300 : 250,
	};
	return Object.fromEntries(
		CLOUDFLARE_BOTS.map((bot) => [bot.alias, bot.name in counts ? [{ count: counts[bot.name] }] : []]),
	);
}

describe("Cloudflare AI crawler observations", () => {
	it("resolves zone and fetches current vs previous UTC bot counts without leaking the token", async () => {
		const gqlCalls: Array<Record<string, unknown>> = [];
		const api = vi.fn<typeof fetch>(async (url, init) => {
			if (String(url).includes("/zones?name=")) {
				return Response.json({ success: true, result: [{ id: "a".repeat(32), name: "example.com" }] });
			}
			gqlCalls.push(JSON.parse(String(init?.body)));
			return Response.json({ data: { viewer: { zones: [mockCloudflareZoneData(gqlCalls.length === 1)] } } });
		});

		const summary = await fetchCloudflareBots({
			token: "cf-secret-token",
			zoneName: "https://example.com/pricing",
			days: 7,
			now: Date.parse("2026-11-30T00:00:00Z"),
			fetchImpl: api,
		});

		expect(gqlCalls).toHaveLength(2);
		expect(summary.zoneName).toBe("example.com");
		expect(summary.windowsUtc.current).toEqual(["2026-11-23T00:00:00.000Z", "2026-11-30T00:00:00.000Z"]);
		expect(summary.windowsUtc.previous).toEqual(["2026-11-16T00:00:00.000Z", "2026-11-23T00:00:00.000Z"]);
		expect(summary.totals).toEqual({ allCurrent: 420, allPrevious: 330, aiCurrent: 120, aiPrevious: 80 });
		const oai = summary.bots.find((b) => b.name === "OAI-SearchBot");
		expect(oai).toMatchObject({ current: 120, previous: 80, delta: 40, changePct: 0.5 });
		expect(JSON.stringify(summary)).not.toContain("cf-secret-token");
	});

	it("redacts API failures and rejects invalid lookback windows before network access", async () => {
		const api = vi.fn<typeof fetch>(async () => new Response("cf-secret-token", { status: 403 }));
		await expect(
			fetchCloudflareBots({ token: "cf-secret-token", zoneName: "example.com", days: 0, fetchImpl: api }),
		).rejects.toThrow("1 and 30");
		expect(api).not.toHaveBeenCalled();

		await expect(
			fetchCloudflareBots({ token: "cf-secret-token", zoneName: "example.com", days: 7, fetchImpl: api }),
		).rejects.toThrow("HTTP 403");
	});
});
