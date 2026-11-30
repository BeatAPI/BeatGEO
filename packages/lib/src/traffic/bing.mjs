// Read-only Bing Webmaster API client (Get* methods only; no URL submission or write methods).

const BING_BASE = "https://ssl.bing.com/webmaster/api.svc/json/";

function cleanApiKey(apiKey) {
	if (typeof apiKey !== "string" || !apiKey.trim()) throw new Error("Bing Webmaster API key is required.");
	return apiKey.trim();
}

export function normalizeBingSiteUrl(value) {
	if (typeof value !== "string" || !value.trim()) throw new Error("Bing site URL is required.");
	const raw = /^https?:\/\//i.test(value.trim()) ? value.trim() : `https://${value.trim()}`;
	let parsed;
	try {
		parsed = new URL(raw);
	} catch {
		throw new Error("Enter a valid HTTP or HTTPS site URL for Bing Webmaster.");
	}
	if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.port)
		throw new Error("Enter a valid HTTP or HTTPS site URL for Bing Webmaster.");
	parsed.hash = "";
	parsed.search = "";
	if (!parsed.pathname) parsed.pathname = "/";
	return parsed.href;
}

export function parseBingDate(value) {
	if (value === null || value === undefined) return null;
	if (typeof value === "number" && Number.isFinite(value)) {
		const ms = value > 10_000_000_000 ? value : value * 1000;
		return new Date(ms).toISOString().slice(0, 10);
	}
	const text = String(value);
	const msMatch = text.match(/-?\d{10,13}/);
	if (msMatch) {
		const raw = Number(msMatch[0]);
		const ms = Math.abs(raw) > 10_000_000_000 ? raw : raw * 1000;
		if (Number.isFinite(ms)) return new Date(ms).toISOString().slice(0, 10);
	}
	if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
	return null;
}

async function bingGet(method, { apiKey, siteUrl, fetchImpl }) {
	const url = new URL(`${BING_BASE}${method}`);
	url.searchParams.set("apikey", apiKey);
	url.searchParams.set("siteUrl", siteUrl);
	let response;
	try {
		response = await fetchImpl(url.href, {
			method: "GET",
			redirect: "error",
			signal: AbortSignal.timeout(30000),
		});
	} catch {
		throw new Error(`Bing Webmaster ${method} request failed or timed out.`);
	}
	if (!response.ok) {
		throw new Error(`Bing Webmaster ${method} HTTP ${response.status}. Check your API key and verified site URL.`);
	}
	let payload;
	try {
		payload = await response.json();
	} catch {
		throw new Error(`Invalid Bing Webmaster ${method} response.`);
	}
	return payload && typeof payload === "object" && "d" in payload ? payload.d : payload;
}

function finiteNumber(value) {
	const n = Number(value ?? 0);
	return Number.isFinite(n) && n >= 0 ? n : 0;
}

function sumTrafficWindow(days, from, to) {
	let clicks = 0;
	let impressions = 0;
	let dayCount = 0;
	for (const row of days) {
		if (row.date >= from && row.date <= to) {
			clicks += row.clicks;
			impressions += row.impressions;
			dayCount += 1;
		}
	}
	return { from, to, clicks, impressions, dayCount };
}

function shiftDate(iso, deltaDays) {
	return new Date(Date.parse(`${iso}T00:00:00Z`) + deltaDays * 86400 * 1000).toISOString().slice(0, 10);
}

export async function fetchBingWebmaster({ apiKey, siteUrl, fetchImpl = fetch }) {
	const key = cleanApiKey(apiKey);
	const normalizedUrl = normalizeBingSiteUrl(siteUrl);

	const [rawTraffic, rawQueries, rawPages, rawCrawl, rawQuota] = await Promise.all([
		bingGet("GetRankAndTrafficStats", { apiKey: key, siteUrl: normalizedUrl, fetchImpl }),
		bingGet("GetQueryStats", { apiKey: key, siteUrl: normalizedUrl, fetchImpl }),
		bingGet("GetPageStats", { apiKey: key, siteUrl: normalizedUrl, fetchImpl }),
		bingGet("GetCrawlStats", { apiKey: key, siteUrl: normalizedUrl, fetchImpl }),
		bingGet("GetUrlSubmissionQuota", { apiKey: key, siteUrl: normalizedUrl, fetchImpl }).catch(() => null),
	]);

	const trafficDays = (Array.isArray(rawTraffic) ? rawTraffic : [])
		.map((row) => ({
			date: parseBingDate(row?.Date),
			clicks: finiteNumber(row?.Clicks),
			impressions: finiteNumber(row?.Impressions),
		}))
		.filter((row) => Boolean(row.date))
		.sort((a, b) => a.date.localeCompare(b.date));

	let cur7d = null;
	let prev7d = null;
	if (trafficDays.length) {
		const latestDate = trafficDays[trafficDays.length - 1].date;
		const curStart = shiftDate(latestDate, -6);
		const prevEnd = shiftDate(curStart, -1);
		const prevStart = shiftDate(curStart, -7);
		cur7d = sumTrafficWindow(trafficDays, curStart, latestDate);
		const prevCandidate = sumTrafficWindow(trafficDays, prevStart, prevEnd);
		prev7d = prevCandidate.dayCount > 0 ? prevCandidate : null;
	}

	const crawlDays = (Array.isArray(rawCrawl) ? rawCrawl : [])
		.map((row) => ({
			date: parseBingDate(row?.Date),
			crawledPages: finiteNumber(row?.CrawledPages),
			crawlErrors: finiteNumber(row?.CrawlErrors),
			inIndex: finiteNumber(row?.InIndex),
			inLinks: finiteNumber(row?.InLinks),
			blockedByRobots: finiteNumber(row?.BlockedByRobotsTxt),
			code4xx: finiteNumber(row?.Code4xx),
			code5xx: finiteNumber(row?.Code5xx),
			code301: finiteNumber(row?.Code301),
		}))
		.filter((row) => Boolean(row.date))
		.sort((a, b) => a.date.localeCompare(b.date));

	const queries = aggregateKeywordRows(Array.isArray(rawQueries) ? rawQueries : [], "Query").slice(0, 200);
	const pages = aggregateKeywordRows(Array.isArray(rawPages) ? rawPages : [], "Query").slice(0, 200);

	const quota =
		rawQuota && typeof rawQuota === "object"
			? {
					dailyQuota: Number.isFinite(Number(rawQuota.DailyQuota)) ? Number(rawQuota.DailyQuota) : null,
					monthlyQuota: Number.isFinite(Number(rawQuota.MonthlyQuota)) ? Number(rawQuota.MonthlyQuota) : null,
				}
			: null;

	return {
		schema: "beat-geo/bing-summary@1",
		site: new URL(normalizedUrl).hostname,
		siteUrl: normalizedUrl,
		fetchedAt: new Date().toISOString(),
		cur7d,
		prev7d,
		latestCrawl: crawlDays.length ? crawlDays[crawlDays.length - 1] : null,
		days: trafficDays.slice(-28),
		crawlDays: crawlDays.slice(-14),
		queries,
		pages,
		quota,
		warning:
			"Bing Webmaster API is read-only here and typically lags by ~1 day. Full 4xx/5xx URL lists are not returned by the API and require exporting from Bing Webmaster Tools.",
	};
}

function mergeKeywordRow(map, row, keyField) {
	const key = typeof row?.[keyField] === "string" ? row[keyField].trim() : "";
	if (!key) return;
	const clicks = finiteNumber(row?.Clicks);
	const impressions = finiteNumber(row?.Impressions);
	const rawPos = Number(row?.AvgImpressionPosition);
	const hasPos = Number.isFinite(rawPos) && rawPos > 0;
	const weight = hasPos ? impressions || 1 : 0;
	const existing = map.get(key) ?? { key, clicks: 0, impressions: 0, weightedPos: 0, weight: 0 };
	existing.clicks += clicks;
	existing.impressions += impressions;
	if (hasPos) {
		existing.weightedPos += rawPos * weight;
		existing.weight += weight;
	}
	map.set(key, existing);
}

function aggregateKeywordRows(rows, keyField) {
	const map = new Map();
	for (const row of rows) mergeKeywordRow(map, row, keyField);
	return [...map.values()]
		.map((item) => ({
			key: item.key,
			clicks: item.clicks,
			impressions: item.impressions,
			ctr: item.impressions > 0 ? item.clicks / item.impressions : 0,
			position: item.weight > 0 ? Number((item.weightedPos / item.weight).toFixed(1)) : 0,
		}))
		.sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
}
