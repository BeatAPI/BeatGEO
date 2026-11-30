import type { GscRow, GscSummary, GscUrlInspection } from "@workspace/lib/traffic/gsc";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { useState } from "react";
import { FormSelect } from "@/components/form-select";
import { DeltaBadge, StatusPill } from "@/components/status-badges";
import { TrendChart } from "@/components/trend-chart";
import { gscPropertyLabel } from "@/lib/gsc-property-label";
import { useT } from "@/lib/i18n";
import type { TrafficData } from "@/server/traffic-core";
import { GscRelationships } from "./search-performance";

type Props = {
	settingsOnly?: boolean;
	showConnect?: boolean;
	data: TrafficData;
	properties: Array<{ siteUrl: string }>;
	propertiesLoading: boolean;
	propertiesFailed: boolean;
	busy: boolean;
	onConnect: () => void;
	onSync: (property?: string) => void;
	onDisconnect: () => void;
	onInspectUrl?: (url: string) => Promise<GscUrlInspection>;
};

export function GscPanel({
	showConnect = true,
	settingsOnly = false,
	data,
	properties,
	propertiesLoading,
	propertiesFailed,
	busy,
	onConnect,
	onSync,
	onDisconnect,
	onInspectUrl,
}: Props) {
	const t = useT();
	const [property, setProperty] = useState("");
	const chosen = property || savedOrDefaultProperty(data, properties);
	const result = data.gsc?.snapshot as GscSummary | null;
	const disabled = busy;

	return (
		<Card className="mb-6">
			<CardHeader>
				<CardTitle>{t("Google Search Console")}</CardTitle>
				<p className="text-sm text-muted-foreground">
					{t("Connect your Google Search Console to view your site's search queries.")}
				</p>
			</CardHeader>
			<CardContent className="space-y-4 min-w-0">
				<div className="flex flex-wrap gap-2">
					{showConnect && (
						<Button disabled={disabled || !data.gaReady} onClick={onConnect}>
							{t(data.gsc?.connected ? "Reconnect Search Console" : "Connect Search Console")}
						</Button>
					)}
					{settingsOnly && data.gsc?.connected && (
						<Button variant="outline" disabled={disabled} onClick={onDisconnect}>
							{t("Disconnect")}
						</Button>
					)}
				</div>
				{showConnect && !data.gaReady && (
					<p className="text-sm text-muted-foreground">
						{t("The workspace owner needs to configure Google authorization first.")}
					</p>
				)}
				{settingsOnly && data.gsc?.connected && (
					<div className="space-y-2 max-w-xl">
						<label htmlFor="gsc-property" className="text-sm">
							{t("Search Console property")}
						</label>
						<FormSelect
							id="gsc-property"
							value={chosen}
							disabled={disabled || !properties.length}
							onValueChange={setProperty}
							placeholder={t("Choose a Search Console property")}
							options={propertyOptions(properties, chosen)}
						/>
						<PropertyStatus loading={propertiesLoading} failed={propertiesFailed} count={properties.length} />
						<Button disabled={disabled || !chosen} onClick={() => onSync(chosen)}>
							{t(data.gsc.config?.property ? "Refresh search data" : "Read search data")}
						</Button>
					</div>
				)}
				{!settingsOnly && (
					<SearchSite property={data.gsc?.config?.property?.id} disabled={disabled} onRefresh={() => onSync()} />
				)}
				{!settingsOnly && result && (
					<GscResultBody data={data} result={result} disabled={disabled} onInspectUrl={onInspectUrl} />
				)}
			</CardContent>
		</Card>
	);
}

function GscResultBody({
	data,
	result,
	disabled,
	onInspectUrl,
}: {
	data: TrafficData;
	result: GscSummary;
	disabled: boolean;
	onInspectUrl?: (url: string) => Promise<GscUrlInspection>;
}) {
	const t = useT();
	const [filter, setFilter] = useState("");
	const [page, setPage] = useState(0);
	const queries = (result.queries ?? []).filter((row) =>
		(row.keys?.[0] ?? "").toLowerCase().includes(filter.toLowerCase()),
	);
	const dailySeries = (result.analysis?.current?.daily?.rows ?? [])
		.filter((row) => Boolean(row.keys?.[0]))
		.map((row) => ({ date: row.keys?.[0] ?? "", value: row.clicks }))
		.sort((a, b) => a.date.localeCompare(b.date));
	return (
		<div className="space-y-4">
			<p className="text-sm text-muted-foreground">
				{result.startDate} – {result.endDate} · {t("Google Search, web results")} · {t("Last successful data fetch")}:{" "}
				{new Date(result.fetchedAt).toLocaleString()}
			</p>
			{result.totals && <GscTotalsGrid totals={result.totals} previous={result.analysis?.previous?.totals ?? null} />}
			{dailySeries.length > 1 && (
				<div className="rounded-lg border p-4">
					<p className="mb-2 text-xs font-medium text-muted-foreground">{t("Daily Google clicks")}</p>
					<div className="h-[160px]">
						<TrendChart data={dailySeries} label={t("Clicks")} color="#7d95ff" unit="count" />
					</div>
				</div>
			)}
			{onInspectUrl && data.gsc?.config?.property?.id && (
				<GscUrlInspector defaultUrl={`https://${data.site}/`} disabled={disabled} onInspectUrl={onInspectUrl} />
			)}
			{result.analysis && <GscRelationships analysis={result.analysis} />}
			<label htmlFor="gsc-filter" className="text-sm">
				{t("Filter search queries")}
			</label>
			<input
				id="gsc-filter"
				className="h-9 w-full rounded-md border bg-background px-3 text-sm"
				value={filter}
				onChange={(event) => {
					setFilter(event.target.value);
					setPage(0);
				}}
			/>
			<div className="overflow-x-auto">
				<table className="w-full text-left text-sm">
					<thead>
						<tr>
							{["Search query", "Clicks", "Impressions", "CTR", "Average position"].map((name) => (
								<th key={name} className="p-2">
									{t(name)}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{queries.slice(page * 50, (page + 1) * 50).map((row) => (
							<tr className="border-t" key={row.keys?.join("|")}>
								<td className="p-2 break-all">{row.keys?.[0]}</td>
								<td className="p-2">{row.clicks}</td>
								<td className="p-2">{row.impressions}</td>
								<td className="p-2">{(row.ctr * 100).toFixed(2)}%</td>
								<td className="p-2">{row.position.toFixed(1)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className="flex items-center gap-3 text-sm">
				<Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
					{t("Previous page")}
				</Button>
				<span>
					{queries.length} {t("queries")}
				</span>
				<Button variant="outline" disabled={(page + 1) * 50 >= queries.length} onClick={() => setPage(page + 1)}>
					{t("Next page")}
				</Button>
			</div>
			<p className="text-xs text-muted-foreground">
				{t(
					"Google may omit queries or return only top rows. Up to 10,000 rows are stored per view; these results are not a complete list of every keyword.",
				)}
			</p>
		</div>
	);
}

function formatPctDelta(cur: number, prev?: number | null) {
	if (prev === undefined || prev === null || prev <= 0) return "";
	const diff = ((cur - prev) / prev) * 100;
	return `${diff > 0 ? "+" : ""}${diff.toFixed(1)}%`;
}

function GscTotalsGrid({ totals, previous }: { totals: GscRow; previous: GscRow | null }) {
	const t = useT();
	const ctrDelta = previous
		? `${totals.ctr >= previous.ctr ? "+" : ""}${((totals.ctr - previous.ctr) * 100).toFixed(2)} pp`
		: "";
	const posDelta = previous
		? `${totals.position >= previous.position ? "+" : ""}${(totals.position - previous.position).toFixed(1)}`
		: "";
	const cards = [
		{
			label: t("Clicks"),
			value: totals.clicks.toLocaleString(),
			delta: formatPctDelta(totals.clicks, previous?.clicks),
			raw: previous ? totals.clicks - previous.clicks : null,
			invert: false,
		},
		{
			label: t("Impressions"),
			value: totals.impressions.toLocaleString(),
			delta: formatPctDelta(totals.impressions, previous?.impressions),
			raw: previous ? totals.impressions - previous.impressions : null,
			invert: false,
		},
		{
			label: t("CTR"),
			value: `${(totals.ctr * 100).toFixed(2)}%`,
			delta: ctrDelta,
			raw: previous ? totals.ctr - previous.ctr : null,
			invert: false,
		},
		{
			label: t("Average position"),
			value: totals.position.toFixed(1),
			delta: posDelta,
			raw: previous ? totals.position - previous.position : null,
			invert: true,
		},
	];
	return (
		<div className="grid grid-cols-2 gap-3 md:grid-cols-4">
			{cards.map((card) => (
				<div key={card.label} className="rounded-lg border p-3 space-y-1.5">
					<div className="text-xs text-muted-foreground">{card.label}</div>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span className="text-xl font-medium tabular-nums">{card.value}</span>
						{card.delta && <DeltaBadge value={card.raw} text={card.delta} invert={card.invert} />}
					</div>
				</div>
			))}
		</div>
	);
}

function GscUrlInspector({
	defaultUrl,
	disabled,
	onInspectUrl,
}: {
	defaultUrl: string;
	disabled: boolean;
	onInspectUrl: (url: string) => Promise<GscUrlInspection>;
}) {
	const t = useT();
	const [target, setTarget] = useState(defaultUrl);
	const [inspecting, setInspecting] = useState(false);
	const [error, setError] = useState("");
	const [inspection, setInspection] = useState<GscUrlInspection | null>(null);

	async function runInspect() {
		if (!target.trim()) return;
		setInspecting(true);
		setError("");
		try {
			setInspection(await onInspectUrl(target.trim()));
		} catch (err) {
			setError(err instanceof Error ? err.message : "Could not inspect this URL.");
		} finally {
			setInspecting(false);
		}
	}

	return (
		<section className="space-y-3 rounded-lg border p-4">
			<h3 className="font-medium text-sm">{t("URL index inspection")}</h3>
			<div className="flex flex-wrap gap-2">
				<Input
					aria-label={t("Page URL to inspect")}
					className="min-w-0 flex-1"
					value={target}
					disabled={inspecting || disabled}
					placeholder={defaultUrl}
					onChange={(e) => setTarget(e.target.value)}
				/>
				<Button variant="outline" disabled={inspecting || disabled || !target.trim()} onClick={runInspect}>
					{t(inspecting ? "Inspecting..." : "Inspect URL")}
				</Button>
			</div>
			{error && (
				<p role="alert" className="text-xs text-destructive">
					{t(error)}
				</p>
			)}
			{inspection && <GscInspectionDetails inspection={inspection} />}
		</section>
	);
}

function GscInspectionDetails({ inspection }: { inspection: GscUrlInspection }) {
	const t = useT();
	const fields = [
		[t("Verdict"), inspection.verdict],
		[t("Coverage state"), inspection.coverageState || "—"],
		[t("Robots.txt state"), inspection.robotsTxtState || "—"],
		[t("Indexing state"), inspection.indexingState || "—"],
		[t("Page fetch"), inspection.pageFetchState || "—"],
		[t("Last crawl"), inspection.lastCrawlTime ? new Date(inspection.lastCrawlTime).toLocaleString() : "—"],
		[t("Google canonical"), inspection.googleCanonical || "—"],
		[t("User canonical"), inspection.userCanonical || "—"],
	];
	const verdictTone = inspection.verdict === "PASS" ? "good" : inspection.verdict === "FAIL" ? "bad" : "warn";
	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-center gap-2 text-xs">
				<StatusPill tone={verdictTone} label={inspection.verdict} />
				{inspection.coverageState && <span className="text-muted-foreground">{inspection.coverageState}</span>}
			</div>
			<dl className="grid grid-cols-2 gap-2 text-xs md:grid-cols-4">
				{fields.map(([k, v]) => (
					<div key={k} className="rounded border p-2 min-w-0">
						<dt className="text-muted-foreground">{k}</dt>
						<dd className="mt-0.5 break-all font-medium">{v}</dd>
					</div>
				))}
			</dl>
		</div>
	);
}

function defaultProperty(properties: Props["properties"]) {
	return properties.length === 1 ? properties[0].siteUrl : "";
}
function PropertyStatus({ loading, failed, count }: { loading: boolean; failed: boolean; count: number }) {
	const t = useT();
	if (loading) return <p className="text-sm text-muted-foreground">{t("Loading...")}</p>;
	if (failed || count) return null;
	return (
		<p className="text-sm text-muted-foreground">{t("No accessible properties were found in this Google account.")}</p>
	);
}

function propertyOptions(properties: Props["properties"], chosen: string) {
	const all = [...properties];
	if (chosen && !all.some((item) => item.siteUrl === chosen)) all.push({ siteUrl: chosen });
	return all.map((item) => ({ value: item.siteUrl, label: gscPropertyLabel(item.siteUrl) }));
}

function savedOrDefaultProperty(data: TrafficData, properties: Props["properties"]) {
	return data.gsc?.config?.property?.id || defaultProperty(properties);
}

function SearchSite({
	property,
	disabled,
	onRefresh,
}: {
	property?: string;
	disabled: boolean;
	onRefresh: () => void;
}) {
	const t = useT();
	if (!property)
		return (
			<p className="text-sm text-muted-foreground">
				{t("Choose your Search Console site in Brand to see search performance here.")}
			</p>
		);
	return (
		<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
			<span className="text-sm">{gscPropertyLabel(property)}</span>
			<Button variant="outline" disabled={disabled} onClick={onRefresh}>
				{t("Refresh search data")}
			</Button>
		</div>
	);
}
