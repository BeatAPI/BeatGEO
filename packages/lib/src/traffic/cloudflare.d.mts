export type CloudflareBotPurpose = "search" | "user" | "training";

export type CloudflareBotDefinition = {
	alias: string;
	name: string;
	platform: string;
	purpose: CloudflareBotPurpose;
};

export type CloudflareBotRow = {
	name: string;
	platform: string;
	purpose: CloudflareBotPurpose;
	current: number;
	previous: number;
	delta: number;
	changePct: number | null;
};

export type CloudflareBotsSummary = {
	schema: "beat-geo/cloudflare-bots@1";
	site: string;
	zoneId: string;
	zoneName: string;
	days: number;
	fetchedAt: string;
	windowsUtc: {
		current: [string, string];
		previous: [string, string];
	};
	totals: {
		allCurrent: number;
		allPrevious: number;
		aiCurrent: number;
		aiPrevious: number;
	};
	bots: CloudflareBotRow[];
	warning: string;
};

export const CLOUDFLARE_BOTS: readonly CloudflareBotDefinition[];

export function resolveCloudflareZone(options: {
	token: string;
	zoneName?: string;
	zoneId?: string;
	fetchImpl?: typeof fetch;
}): Promise<{ id: string; name: string }>;

export function fetchCloudflareBots(options: {
	token: string;
	zoneName?: string;
	zoneId?: string;
	days?: number;
	now?: number;
	fetchImpl?: typeof fetch;
}): Promise<CloudflareBotsSummary>;
