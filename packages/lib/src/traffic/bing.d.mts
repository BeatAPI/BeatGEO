export type BingTrafficDay = {
	date: string;
	clicks: number;
	impressions: number;
};

export type BingTrafficWindow = {
	from: string;
	to: string;
	clicks: number;
	impressions: number;
	dayCount: number;
};

export type BingCrawlDay = {
	date: string;
	crawledPages: number;
	crawlErrors: number;
	inIndex: number;
	inLinks: number;
	blockedByRobots: number;
	code4xx: number;
	code5xx: number;
	code301: number;
};

export type BingRow = {
	key: string;
	clicks: number;
	impressions: number;
	ctr: number;
	position: number;
};

export type BingSummary = {
	schema: "beat-geo/bing-summary@1";
	site: string;
	siteUrl: string;
	fetchedAt: string;
	cur7d: BingTrafficWindow | null;
	prev7d: BingTrafficWindow | null;
	latestCrawl: BingCrawlDay | null;
	days: BingTrafficDay[];
	crawlDays: BingCrawlDay[];
	queries: BingRow[];
	pages: BingRow[];
	quota: { dailyQuota: number | null; monthlyQuota: number | null } | null;
	warning: string;
};

export function normalizeBingSiteUrl(value: string): string;
export function parseBingDate(value: unknown): string | null;
export function fetchBingWebmaster(options: {
	apiKey: string;
	siteUrl: string;
	fetchImpl?: typeof fetch;
}): Promise<BingSummary>;
