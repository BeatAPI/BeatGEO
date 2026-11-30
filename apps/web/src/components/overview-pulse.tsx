import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { SiteAudit } from "@workspace/lib/site-audit";
import type { BingSummary } from "@workspace/lib/traffic/bing";
import type { CloudflareBotsSummary } from "@workspace/lib/traffic/cloudflare";
import type { GaSummary } from "@workspace/lib/traffic/ga";
import type { GscSummary } from "@workspace/lib/traffic/gsc";
import { DeltaBadge, StatusPill } from "@/components/status-badges";
import { useBrandParams } from "@/hooks/use-route-params";
import { useLocale, useT } from "@/lib/i18n";
import { getSiteAuditFn } from "@/server/site-audit-fn";
import { getTrafficFn } from "@/server/traffic-fn";

function pctLabel(cur: number, prev?: number | null) {
	if (prev === undefined || prev === null || prev <= 0) return "";
	const diff = ((cur - prev) / prev) * 100;
	return `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%`;
}

export function OverviewPulse({ brandId }: { brandId: string }) {
	const t = useT();
	const { locale } = useLocale();
	const params = useBrandParams();
	const num = (v: number) => new Intl.NumberFormat(locale).format(v);

	const traffic = useQuery({
		queryKey: ["traffic", brandId],
		queryFn: () => getTrafficFn({ data: { brandId } }),
		retry: false,
	});
	const audit = useQuery({
		queryKey: ["site-audit", brandId],
		queryFn: () => getSiteAuditFn({ data: { brandId } }),
		retry: false,
	});

	return (
		<section
			aria-label={t("Search and technical pulse")}
			className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
		>
			<GscPulseCard
				connected={Boolean(traffic.data?.gsc?.connected)}
				gsc={traffic.data?.gsc?.snapshot as GscSummary | null | undefined}
				params={params}
				num={num}
			/>
			<BingPulseCard
				connected={Boolean(traffic.data?.bing?.connected)}
				bing={traffic.data?.bing?.snapshot as BingSummary | null | undefined}
				params={params}
				num={num}
			/>
			<CrawlsPulseCard
				connected={Boolean(traffic.data?.cloudflare?.connected || traffic.data?.ga?.connected)}
				cf={traffic.data?.cloudflare?.snapshot as CloudflareBotsSummary | null | undefined}
				ga={traffic.data?.ga?.snapshot as GaSummary | null | undefined}
				params={params}
				num={num}
			/>
			<AuditPulseCard audit={audit.data?.result} params={params} />
		</section>
	);
}

function GscPulseCard({
	connected,
	gsc,
	params,
	num,
}: {
	connected: boolean;
	gsc: GscSummary | null | undefined;
	params: ReturnType<typeof useBrandParams>;
	num: (v: number) => string;
}) {
	const t = useT();
	const totals = gsc?.totals;
	const prevClicks = gsc?.analysis?.previous?.totals?.clicks ?? null;
	const pct = totals ? pctLabel(totals.clicks, prevClicks) : "";
	const delta = totals && prevClicks !== null ? totals.clicks - prevClicks : null;
	const badge = totals ? (
		pct ? (
			<DeltaBadge value={delta} text={pct} />
		) : (
			<StatusPill tone="neutral" label={t("{count} impressions", { count: num(totals.impressions) })} />
		)
	) : (
		<StatusPill tone="neutral" label={t(connected ? "Sync data →" : "Connect →")} />
	);
	return (
		<PulseCard
			title={t("Google Search (28d)")}
			to="/app/org/$org/brand/$brand/search-console"
			fallbackTo="/app/org/$org/brand/$brand/settings/brand"
			fallbackHash="sources"
			params={params}
			hasData={Boolean(totals)}
			value={totals ? `${num(totals.clicks)} ${t("clicks")}` : t(connected ? "Connected · No data" : "Not connected")}
			badge={badge}
		/>
	);
}

function BingPulseCard({
	connected,
	bing,
	params,
	num,
}: {
	connected: boolean;
	bing: BingSummary | null | undefined;
	params: ReturnType<typeof useBrandParams>;
	num: (v: number) => string;
}) {
	const t = useT();
	const cur = bing?.cur7d;
	const prev = bing?.prev7d;
	const pct = cur && prev ? pctLabel(cur.clicks, prev.clicks) : "";
	const delta = cur && prev ? cur.clicks - prev.clicks : null;
	const badge = cur ? (
		pct ? (
			<DeltaBadge value={delta} text={pct} />
		) : (
			<StatusPill tone="neutral" label={t("{count} impressions", { count: num(cur.impressions) })} />
		)
	) : (
		<StatusPill tone="neutral" label={t(connected ? "Sync data →" : "Connect →")} />
	);
	return (
		<PulseCard
			title={t("Bing Webmaster (7d)")}
			to="/app/org/$org/brand/$brand/search-console"
			fallbackTo="/app/org/$org/brand/$brand/settings/brand"
			fallbackHash="sources"
			params={params}
			hasData={Boolean(cur)}
			value={cur ? `${num(cur.clicks)} ${t("clicks")}` : t(connected ? "Connected · No data" : "Not connected")}
			badge={badge}
		/>
	);
}

function crawlsBadge(
	connected: boolean,
	cf: CloudflareBotsSummary | null | undefined,
	ga: GaSummary | null | undefined,
	t: ReturnType<typeof useT>,
) {
	if (cf) {
		const cfPct = pctLabel(cf.totals.aiCurrent, cf.totals.aiPrevious);
		return cfPct ? (
			<DeltaBadge value={cf.totals.aiCurrent - cf.totals.aiPrevious} text={cfPct} />
		) : (
			<StatusPill tone="neutral" label={`${cf.days}d`} />
		);
	}
	if (ga) return <StatusPill tone="good" label={`${ga.platforms.length} ${t("platforms")}`} />;
	return <StatusPill tone="neutral" label={t(connected ? "Sync data →" : "Connect →")} />;
}

function CrawlsPulseCard({
	connected,
	cf,
	ga,
	params,
	num,
}: {
	connected: boolean;
	cf: CloudflareBotsSummary | null | undefined;
	ga: GaSummary | null | undefined;
	params: ReturnType<typeof useBrandParams>;
	num: (v: number) => string;
}) {
	const t = useT();
	const value = cf
		? `${num(cf.totals.aiCurrent)} ${t("bot hits")}`
		: ga
			? `${num(ga.totals.sessions)} ${t("AI sessions")}`
			: t(connected ? "Connected · No data" : "Not connected");
	return (
		<PulseCard
			title={t("AI crawlers & referrals")}
			to="/app/org/$org/brand/$brand/traffic"
			fallbackTo="/app/org/$org/brand/$brand/settings/brand"
			fallbackHash="sources"
			params={params}
			hasData={Boolean(cf || ga)}
			value={value}
			badge={crawlsBadge(connected, cf, ga, t)}
		/>
	);
}

function AuditPulseCard({
	audit,
	params,
}: {
	audit: SiteAudit | undefined;
	params: ReturnType<typeof useBrandParams>;
}) {
	const t = useT();
	const issues = audit ? audit.evaluated - audit.passed : 0;
	const badge = !audit ? (
		<StatusPill tone="good" label={t("Free 3s check →")} />
	) : audit.evaluated === 0 ? (
		<StatusPill tone="neutral" label={t("{count} unknown", { count: audit.total })} />
	) : (
		<StatusPill
			tone={issues === 0 ? "good" : "warn"}
			label={issues === 0 ? t("All passed") : t("{count} issues", { count: issues })}
		/>
	);
	return (
		<PulseCard
			title={t("AEO website check")}
			to="/app/org/$org/brand/$brand/opportunities"
			hash="website"
			fallbackTo="/app/org/$org/brand/$brand/opportunities"
			fallbackHash="website"
			params={params}
			hasData={Boolean(audit)}
			value={audit ? `${audit.passed} / ${audit.evaluated} ${t("passed")}` : t("Ready to scan")}
			badge={badge}
		/>
	);
}

function PulseCard({
	title,
	to,
	hash,
	fallbackTo,
	fallbackHash,
	params,
	hasData,
	value,
	badge,
}: {
	title: string;
	to:
		| "/app/org/$org/brand/$brand/search-console"
		| "/app/org/$org/brand/$brand/traffic"
		| "/app/org/$org/brand/$brand/opportunities";
	hash?: string;
	fallbackTo: "/app/org/$org/brand/$brand/settings/brand" | "/app/org/$org/brand/$brand/opportunities";
	fallbackHash?: string;
	params: ReturnType<typeof useBrandParams>;
	hasData: boolean;
	value: string;
	badge: React.ReactNode;
}) {
	const destination = hasData ? to : fallbackTo;
	const targetHash = hasData ? hash : fallbackHash;
	return (
		<Link
			to={destination}
			params={params}
			hash={targetHash}
			className="flex flex-col justify-between gap-2 rounded-xl border bg-card p-4 transition-colors hover:border-ring/50 hover:bg-accent/40"
		>
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs font-medium text-muted-foreground">{title}</span>
				{badge}
			</div>
			<div className={`text-lg font-medium tabular-nums ${hasData ? "text-foreground" : "text-muted-foreground"}`}>
				{value}
			</div>
		</Link>
	);
}
