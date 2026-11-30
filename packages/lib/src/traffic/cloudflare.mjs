// Read-only Cloudflare GraphQL crawler counts. UA substring matches are unverified declarations.

const CLOUDFLARE_API = "https://api.cloudflare.com/client/v4";

export const CLOUDFLARE_BOTS = Object.freeze(
	[
		["OAI-SearchBot", "OpenAI", "search"],
		["ChatGPT-User", "OpenAI", "user"],
		["GPTBot", "OpenAI", "training"],
		["Claude-SearchBot", "Anthropic", "search"],
		["Claude-User", "Anthropic", "user"],
		["ClaudeBot", "Anthropic", "training"],
		["PerplexityBot", "Perplexity", "search"],
		["Perplexity-User", "Perplexity", "user"],
		["Googlebot", "Google", "search"],
		["bingbot", "Bing", "search"],
		["Applebot", "Apple", "search"],
		["YandexBot", "Yandex", "search"],
		["DuckAssistBot", "DuckDuckGo", "search"],
		["MistralAI-User", "Mistral", "user"],
		["Bytespider", "ByteDance", "training"],
		["CCBot", "CommonCrawl", "training"],
		["meta-externalagent", "Meta", "training"],
		["Amazonbot", "Amazon", "training"],
	].map(([name, platform, purpose], index) =>
		Object.freeze({
			alias: `b${index}`,
			name,
			platform,
			purpose,
		}),
	),
);

function cleanZoneName(value) {
	if (typeof value !== "string") throw new Error("Cloudflare zone name is required.");
	const trimmed = value
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\//, "")
		.replace(/\/.*$/, "")
		.replace(/\.$/, "");
	if (!trimmed || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(trimmed))
		throw new Error("Enter a valid domain name for the Cloudflare zone.");
	return trimmed;
}

function cleanToken(token) {
	if (typeof token !== "string" || !token.trim()) throw new Error("Cloudflare API token is required.");
	return token.trim();
}

async function cfRequest(url, token, body, fetchImpl) {
	let response;
	try {
		response = await fetchImpl(url, {
			method: body ? "POST" : "GET",
			redirect: "error",
			headers: {
				Authorization: `Bearer ${token}`,
				...(body ? { "Content-Type": "application/json" } : {}),
			},
			...(body ? { body: JSON.stringify(body) } : {}),
			signal: AbortSignal.timeout(30000),
		});
	} catch {
		throw new Error("Cloudflare request failed or timed out.");
	}
	if (!response.ok) {
		throw new Error(
			`Cloudflare API HTTP ${response.status}. Check token permissions (Zone Analytics:Read and Logs:Read).`,
		);
	}
	try {
		return await response.json();
	} catch {
		throw new Error("Invalid Cloudflare API response.");
	}
}

export async function resolveCloudflareZone({ token, zoneName, zoneId, fetchImpl = fetch }) {
	const auth = cleanToken(token);
	if (typeof zoneId === "string" && zoneId.trim()) {
		const id = zoneId.trim();
		if (!/^[a-f0-9]{32}$/i.test(id)) throw new Error("Cloudflare zone ID must be a 32-character hex string.");
		return { id, name: zoneName ? cleanZoneName(zoneName) : id };
	}
	const name = cleanZoneName(zoneName);
	const url = `${CLOUDFLARE_API}/zones?name=${encodeURIComponent(name)}`;
	const data = await cfRequest(url, auth, null, fetchImpl);
	if (data.success === false) throw new Error("Cloudflare zone lookup failed. Check token permissions.");
	const zones = Array.isArray(data.result) ? data.result : [];
	if (!zones.length || typeof zones[0]?.id !== "string")
		throw new Error(`No Cloudflare zone found for ${name}. Check the domain or Zone:Read permission.`);
	return { id: zones[0].id, name: typeof zones[0].name === "string" ? zones[0].name : name };
}

function buildBotQuery() {
	const fields = CLOUDFLARE_BOTS.map(
		(bot) =>
			`${bot.alias}: httpRequestsAdaptiveGroups(limit:1,filter:{datetime_geq:$a,datetime_lt:$b,userAgent_like:"%${bot.name}%"}){count}`,
	).join("\n");
	return `query($z:String!,$a:Time!,$b:Time!){viewer{zones(filter:{zoneTag:$z}){\n${fields}\n}}}`;
}

async function queryWindow({ token, zoneId, from, to, fetchImpl }) {
	const data = await cfRequest(
		`${CLOUDFLARE_API}/graphql`,
		token,
		{ query: buildBotQuery(), variables: { z: zoneId, a: from, b: to } },
		fetchImpl,
	);
	if (Array.isArray(data.errors) && data.errors.length) {
		throw new Error("Cloudflare GraphQL query failed. Confirm the token has Zone Analytics:Read and Logs:Read.");
	}
	const zone = data?.data?.viewer?.zones?.[0];
	if (!zone || typeof zone !== "object") throw new Error("Cloudflare returned no zone analytics for this window.");
	const counts = {};
	for (const bot of CLOUDFLARE_BOTS) {
		const groups = zone[bot.alias];
		const count = Array.isArray(groups) && groups.length ? Number(groups[0]?.count ?? 0) : 0;
		counts[bot.name] = Number.isFinite(count) && count >= 0 ? count : 0;
	}
	return counts;
}

export async function fetchCloudflareBots({ token, zoneName, zoneId, days = 7, now = Date.now(), fetchImpl = fetch }) {
	const auth = cleanToken(token);
	if (!Number.isInteger(days) || days < 1 || days > 30)
		throw new Error("Cloudflare lookback window must be between 1 and 30 days.");
	const zone = await resolveCloudflareZone({ token: auth, zoneName, zoneId, fetchImpl });
	const endMs = Math.floor(now / 1000) * 1000;
	const dayMs = 86400 * 1000;
	const curStart = new Date(endMs - days * dayMs).toISOString();
	const curEnd = new Date(endMs).toISOString();
	const prevStart = new Date(endMs - days * 2 * dayMs).toISOString();

	const [currentCounts, previousCounts] = await Promise.all([
		queryWindow({ token: auth, zoneId: zone.id, from: curStart, to: curEnd, fetchImpl }),
		queryWindow({ token: auth, zoneId: zone.id, from: prevStart, to: curStart, fetchImpl }),
	]);

	const bots = CLOUDFLARE_BOTS.map((bot) => {
		const current = currentCounts[bot.name] ?? 0;
		const previous = previousCounts[bot.name] ?? 0;
		const delta = current - previous;
		const changePct = previous > 0 ? delta / previous : null;
		return {
			name: bot.name,
			platform: bot.platform,
			purpose: bot.purpose,
			current,
			previous,
			delta,
			changePct,
		};
	}).sort((a, b) => b.current - a.current || b.previous - a.previous);

	const totalCurrent = bots.reduce((sum, item) => sum + item.current, 0);
	const totalPrevious = bots.reduce((sum, item) => sum + item.previous, 0);
	const aiFilter = (item) => !["Google", "Bing", "Apple", "Yandex"].includes(item.platform);
	const aiCurrent = bots.filter(aiFilter).reduce((sum, item) => sum + item.current, 0);
	const aiPrevious = bots.filter(aiFilter).reduce((sum, item) => sum + item.previous, 0);

	return {
		schema: "beat-geo/cloudflare-bots@1",
		site: zone.name,
		zoneId: zone.id,
		zoneName: zone.name,
		days,
		fetchedAt: new Date(endMs).toISOString(),
		windowsUtc: {
			current: [curStart, curEnd],
			previous: [prevStart, curStart],
		},
		totals: {
			allCurrent: totalCurrent,
			allPrevious: totalPrevious,
			aiCurrent,
			aiPrevious,
		},
		bots,
		warning:
			"Counts are UTC HTTP request totals matched by User-Agent substring via Cloudflare GraphQL; spoofed User-Agents are included and requests do not prove indexing or citation.",
	};
}
