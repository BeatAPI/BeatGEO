import type { GaPerformance } from "@workspace/lib/traffic/ga";
import { compareGscRows, type GscAnalysis, type GscDataset, type GscRowComparison } from "@workspace/lib/traffic/gsc";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { useMemo, useState } from "react";
import { FormSelect } from "@/components/form-select";
import { DeltaBadge } from "@/components/status-badges";
import { useT } from "@/lib/i18n";

type GscViewMode = "countries" | "pageMovers" | "queryMovers" | "queryPages" | "daily" | "dailyPages";
type GscComparisonMode = "countries" | "pageMovers" | "queryMovers";

function formatDelta(value: number | null, invertSign = false) {
	if (value === null) return "—";
	const sign = value > 0 ? "+" : "";
	return invertSign ? `${sign}${value.toFixed(1)}` : `${sign}${value}`;
}

function buildComparisonRows(analysis: GscAnalysis, mode: GscComparisonMode): GscRowComparison[] {
	if (mode === "countries") {
		return compareGscRows(analysis.current.countries?.rows ?? [], analysis.previous.countries?.rows ?? []).sort(
			(a, b) =>
				(b.current?.clicks ?? -1) - (a.current?.clicks ?? -1) ||
				(b.current?.impressions ?? -1) - (a.current?.impressions ?? -1),
		);
	}
	const cur = mode === "pageMovers" ? analysis.current.pages : analysis.current.queries;
	const prev = mode === "pageMovers" ? analysis.previous.pages : analysis.previous.queries;
	return compareGscRows(cur ?? [], prev ?? []).sort(
		(a, b) =>
			Math.abs(b.clicksDelta ?? 0) - Math.abs(a.clicksDelta ?? 0) ||
			(b.current?.clicks ?? 0) - (a.current?.clicks ?? 0),
	);
}

function isComparisonMode(mode: GscViewMode): mode is GscComparisonMode {
	return mode === "countries" || mode === "pageMovers" || mode === "queryMovers";
}

export function GscRelationships({ analysis }: { analysis: GscAnalysis }) {
	const t = useT();
	const [period, setPeriod] = useState<"current" | "previous">("current");
	const [dataset, setDataset] = useState<GscViewMode>(analysis.current.countries ? "countries" : "queryPages");
	const [offset, setOffset] = useState(0),
		[filter, setFilter] = useState("");
	const comparison = isComparisonMode(dataset);
	const comparisonRows = useMemo(
		() => (comparison ? buildComparisonRows(analysis, dataset) : []),
		[analysis, comparison, dataset],
	);
	const filteredComparison = comparisonRows.filter((row) => row.key.toLowerCase().includes(filter.toLowerCase()));
	const window = analysis[period];
	const rawData = comparison ? null : window[dataset];
	const rawRows = (rawData?.rows ?? []).filter((row) =>
		row.keys?.some((key) => key.toLowerCase().includes(filter.toLowerCase())),
	);

	const comparisonLimitReached =
		dataset === "countries"
			? Boolean(analysis.current.countries?.limitReached || analysis.previous.countries?.limitReached)
			: Boolean(analysis.current.limitReached || analysis.previous.limitReached);
	const limitReached = comparison ? comparisonLimitReached : Boolean(rawData?.limitReached);

	return (
		<section className="space-y-3 rounded-lg border p-4">
			<h3 className="font-medium">{t("Queries, pages, countries and period changes")}</h3>
			<div className="flex flex-wrap gap-3">
				{!comparison && (
					<FormSelect
						aria-label={t("Comparison period")}
						className="w-full sm:w-auto sm:min-w-44"
						value={period}
						onValueChange={(value) => {
							setPeriod(value);
							setOffset(0);
						}}
						options={[
							{ value: "current", label: t("Current period") },
							{ value: "previous", label: t("Previous period") },
						]}
					/>
				)}
				<FormSelect
					aria-label={t("Search evidence view")}
					className="w-full sm:w-auto sm:min-w-48"
					value={dataset}
					onValueChange={(value) => {
						setDataset(value as GscViewMode);
						setOffset(0);
					}}
					options={[
						...(analysis.current.countries ? [{ value: "countries", label: t("Countries (period comparison)") }] : []),
						{ value: "pageMovers", label: t("Top page movers") },
						{ value: "queryMovers", label: t("Top query movers") },
						{ value: "queryPages", label: t("Query × page") },
						{ value: "daily", label: t("Daily totals") },
						{ value: "dailyPages", label: t("Date × page") },
					]}
				/>
				<Input
					aria-label={t("Filter search evidence")}
					placeholder={t("Filter search evidence")}
					className="w-full sm:max-w-xs"
					value={filter}
					onChange={(e) => {
						setFilter(e.target.value);
						setOffset(0);
					}}
				/>
			</div>
			<p className="text-xs text-muted-foreground">
				{comparison
					? `${analysis.current.startDate} – ${analysis.current.endDate} vs ${analysis.previous.startDate} – ${analysis.previous.endDate}`
					: `${window.startDate} – ${window.endDate}`}{" "}
				· {analysis.timezone} · {t("Missing dates or rows are unknown, not zero.")}
			</p>
			{limitReached && <p role="status">{t("Row limit reached. This view is incomplete.")}</p>}
			{comparison ? (
				<GscComparisonTable mode={dataset} rows={filteredComparison.slice(offset, offset + 50)} />
			) : (
				rawData && <GscRawTable data={rawData} rows={rawRows.slice(offset, offset + 50)} />
			)}
			<Paging offset={offset} total={comparison ? filteredComparison.length : rawRows.length} setOffset={setOffset} />
		</section>
	);
}

function GscComparisonTable({ mode, rows }: { mode: GscComparisonMode; rows: GscRowComparison[] }) {
	const t = useT();
	const firstCol = mode === "countries" ? "Country" : mode === "pageMovers" ? "Page" : "Search query";
	return (
		<div className="overflow-x-auto">
			<table className="w-full text-left text-sm">
				<thead>
					<tr>
						{[firstCol, "Clicks", "Clicks Δ", "Impressions", "Impressions Δ", "Average position", "Position Δ"].map(
							(label) => (
								<th key={label} className="p-2 whitespace-nowrap">
									{t(label)}
								</th>
							),
						)}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.key} className="border-t">
							<td className="p-2 break-all">{mode === "countries" ? row.key.toUpperCase() : row.key}</td>
							<td className="p-2 tabular-nums">{row.current ? row.current.clicks : "—"}</td>
							<td className="p-2 tabular-nums">
								<DeltaBadge value={row.clicksDelta} text={formatDelta(row.clicksDelta)} />
							</td>
							<td className="p-2 tabular-nums">{row.current ? row.current.impressions : "—"}</td>
							<td className="p-2 tabular-nums">
								<DeltaBadge value={row.impressionsDelta} text={formatDelta(row.impressionsDelta)} />
							</td>
							<td className="p-2 tabular-nums">{row.current ? row.current.position.toFixed(1) : "—"}</td>
							<td className="p-2 tabular-nums">
								<DeltaBadge value={row.positionDelta} text={formatDelta(row.positionDelta, true)} invert />
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

function GscRawTable({ data, rows }: { data: GscDataset; rows: GscDataset["rows"] }) {
	const t = useT();
	return (
		<div className="overflow-x-auto">
			<table className="w-full text-left text-sm">
				<thead>
					<tr>
						{[...data.dimensions, "Clicks", "Impressions", "CTR", "Average position"].map((label) => (
							<th key={label} className="p-2">
								{t(label)}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={JSON.stringify(row.keys)} className="border-t">
							{row.keys?.map((key, i) => (
								<td className="p-2 break-all" key={data.dimensions[i]}>
									{key}
								</td>
							))}
							<td className="p-2">{row.clicks}</td>
							<td className="p-2">{row.impressions}</td>
							<td className="p-2">{(row.ctr * 100).toFixed(2)}%</td>
							<td className="p-2">{row.position.toFixed(1)}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
export function GaPerformancePanel({ data }: { data: GaPerformance }) {
	const t = useT();
	const [period, setPeriod] = useState<"current" | "previous">("current");
	const [preset, setPreset] = useState<"channels" | "organicPages" | "googleOrganicPages">("channels");
	const [offset, setOffset] = useState(0);
	const window = data[period],
		report = window[preset];
	return (
		<section className="space-y-3 rounded-lg border p-4">
			<h3 className="font-medium">{t("Acquisition and organic search")}</h3>
			<div className="flex flex-wrap gap-3">
				<FormSelect
					aria-label={t("Comparison period")}
					className="w-full sm:w-auto sm:min-w-44"
					value={period}
					onValueChange={(value) => {
						setPeriod(value);
						setOffset(0);
					}}
					options={[
						{ value: "current", label: t("Current period") },
						{ value: "previous", label: t("Previous period") },
					]}
				/>
				<FormSelect
					aria-label={t("Acquisition view")}
					className="w-full sm:w-auto sm:min-w-44"
					value={preset}
					onValueChange={(value) => {
						setPreset(value);
						setOffset(0);
					}}
					options={[
						{ value: "channels", label: t("All channels") },
						{ value: "organicPages", label: t("Organic search landing pages") },
						{ value: "googleOrganicPages", label: t("Google organic landing pages") },
					]}
				/>
			</div>
			<p className="text-xs text-muted-foreground">
				{data.site} · {window.startDate} – {window.endDate} · {data.timeZone}
			</p>
			<p className="text-xs text-muted-foreground">
				{t(
					"Key events are counts; session key event rate is supplied by GA. Do not infer conversions for individual search queries.",
				)}
			</p>
			{report.limitReached && <p role="status">{t("Row limit reached. This view is incomplete.")}</p>}
			{report.metadata.some((m) => m.subjectToThresholding || m.dataLossFromOtherRow || m.sampled || m.restricted) && (
				<p role="status">
					{t("Google reports thresholding, sampling or grouped rows. Interpret this view with caution.")}
				</p>
			)}
			<div className="overflow-x-auto">
				<table className="w-full text-left text-sm">
					<thead>
						<tr>
							{[...report.dimensions, "Sessions", "Engaged sessions", "Key events", "Session key event rate"].map(
								(label) => (
									<th key={label} className="p-2">
										{t(label)}
									</th>
								),
							)}
						</tr>
					</thead>
					<tbody>
						{report.rows.slice(offset, offset + 50).map((row) => (
							<tr key={JSON.stringify(row.dimensions)} className="border-t">
								{report.dimensions.map((key) => (
									<td key={key} className="p-2 break-all">
										{row.dimensions[key]}
									</td>
								))}
								<td className="p-2">{row.metrics.sessions}</td>
								<td className="p-2">{row.metrics.engagedSessions}</td>
								<td className="p-2">{row.metrics.keyEvents}</td>
								<td className="p-2">{(row.metrics.sessionKeyEventRate * 100).toFixed(2)}%</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<Paging offset={offset} total={report.rows.length} setOffset={setOffset} />
		</section>
	);
}
function Paging({ offset, total, setOffset }: { offset: number; total: number; setOffset: (n: number) => void }) {
	const t = useT();
	return (
		<div className="flex flex-wrap items-center gap-3 text-sm">
			<Button variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))}>
				{t("Previous page")}
			</Button>
			<span>
				{Math.min(offset + 50, total)} / {total}
			</span>
			<Button variant="outline" disabled={offset + 50 >= total} onClick={() => setOffset(offset + 50)}>
				{t("Next page")}
			</Button>
		</div>
	);
}
