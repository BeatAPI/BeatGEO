export const GSC_SCOPE: string;
export type GscRow = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
export type GscSummary = {
	schema: "beat-geo/gsc-summary@1";
	analysis?: GscAnalysis;
	site: string;
	siteUrl: string;
	startDate: string;
	endDate: string;
	fetchedAt: string;
	totals: GscRow | null;
	pages: GscRow[];
	queries: GscRow[];
	limitReached: boolean;
	warning: string;
};
export function listGscProperties(
	token: string,
	options?: { fetchImpl?: typeof fetch },
): Promise<Array<{ siteUrl: string; permissionLevel: string }>>;
export function fetchGsc(options: {
	token: string;
	siteUrl: string;
	startDate: string;
	endDate: string;
	fetchImpl?: typeof fetch;
}): Promise<GscSummary>;
export type GscDataset = {
	dimensions: string[];
	rows: GscRow[];
	returnedRows: number;
	limitReached: boolean;
	providerLimited: boolean;
};
export type GscWindow = Omit<GscSummary, "analysis"> & {
	daily: GscDataset;
	queryPages: GscDataset;
	dailyPages: GscDataset;
	countries?: GscDataset;
};
export type GscAnalysis = {
	schema: "beat-geo/gsc-analysis@1";
	timezone: string;
	current: GscWindow;
	previous: GscWindow;
};
export function fetchGscAnalysis(options: {
	token: string;
	siteUrl: string;
	startDate: string;
	endDate: string;
	maxRows?: number;
	fetchImpl?: typeof fetch;
}): Promise<GscSummary & { analysis: GscAnalysis }>;

export type GscUrlInspection = {
	schema: "beat-geo/gsc-inspection@1";
	url: string;
	siteUrl: string;
	inspectedAt: string;
	verdict: string;
	coverageState: string;
	robotsTxtState: string;
	indexingState: string;
	pageFetchState: string;
	lastCrawlTime: string | null;
	googleCanonical: string | null;
	userCanonical: string | null;
	crawledAs: string | null;
};

export function inspectGscUrl(options: {
	token: string;
	siteUrl: string;
	inspectionUrl: string;
	fetchImpl?: typeof fetch;
}): Promise<GscUrlInspection>;

export type GscRowComparison = {
	key: string;
	current: GscRow | null;
	previous: GscRow | null;
	clicksDelta: number | null;
	impressionsDelta: number | null;
	positionDelta: number | null;
};

export function compareGscRows(currentRows: GscRow[], previousRows: GscRow[]): GscRowComparison[];
