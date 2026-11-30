import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AeoSignals, AuditCheck } from "@workspace/lib/site-audit";
import { Button } from "@workspace/ui/components/button";
import { StatusPill } from "@/components/status-badges";
import { useLocale, useT } from "@/lib/i18n";
import { getSiteAuditFn, runSiteAuditFn } from "@/server/site-audit-fn";

const labels: Record<string, string> = {
	page: "Homepage",
	title: "Page title",
	description: "Description",
	heading: "Main heading",
	indexing: "Indexing directives",
	canonical: "Canonical URL",
	structured_data: "Structured data",
	ssr_content: "SSR content & bot protection",
	robots: "Crawler rules",
	sitemap: "Sitemap",
	ai_crawlers: "AI crawler robots.txt policy",
	llms_txt: "llms.txt discovery",
	ua_access: "AI crawler User-Agent probe",
};

function checkTone(state: AuditCheck["state"]) {
	if (state === "pass") return "good" as const;
	if (state === "issue") return "bad" as const;
	return "neutral" as const;
}

export function SiteAudit({ brandId }: { brandId: string }) {
	const t = useT();
	const { locale } = useLocale();
	const client = useQueryClient();
	const queryKey = ["site-audit", brandId];
	const query = useQuery({ queryKey, queryFn: () => getSiteAuditFn({ data: { brandId } }) });
	const mutation = useMutation({
		mutationFn: () => runSiteAuditFn({ data: { brandId } }),
		onSuccess: (data) => client.setQueryData(queryKey, data),
	});
	const result = query.data?.result;
	return (
		<section className="space-y-5" aria-label={t("Website check")}>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 className="font-semibold">{t("Website check")}</h2>
					<p className="mt-1 text-sm text-muted-foreground">
						{t(
							"Checks public HTML, SSR text, JSON-LD types, robots.txt AI crawler rules, /llms.txt, sitemap.xml and AI User-Agent probes. No API credits.",
						)}
					</p>
				</div>
				<Button disabled={mutation.isPending} onClick={() => mutation.mutate()}>
					{t(mutation.isPending ? "Checking website…" : "Check website")}
				</Button>
			</div>
			{(query.error || mutation.error) && (
				<p
					role="alert"
					className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
				>
					{t(mutation.error?.message || "Website check unavailable.")}
				</p>
			)}
			{result && (
				<>
					<div className="flex flex-wrap items-center gap-2 text-sm">
						<StatusPill
							tone={result.passed === result.evaluated && result.evaluated > 0 ? "good" : "warn"}
							label={t("{passed} / {evaluated} passed", { passed: result.passed, evaluated: result.evaluated })}
						/>
						{result.total > result.evaluated && (
							<StatusPill tone="neutral" label={t("{count} unknown", { count: result.total - result.evaluated })} />
						)}
						<span className="text-xs text-muted-foreground">
							<time dateTime={result.checkedAt}>{new Date(result.checkedAt).toLocaleString(locale)}</time>
						</span>
					</div>
					{result.aeo && <AeoSummaryStrip aeo={result.aeo} />}
					<div className="divide-y rounded-xl border bg-card">
						{result.checks.map((check) => (
							<details key={check.id} className="px-4 py-3">
								<summary className="flex cursor-pointer items-center justify-between gap-4 text-sm">
									<span className="font-medium">{t(labels[check.id] || check.id)}</span>
									<StatusPill
										tone={checkTone(check.state)}
										label={t(
											check.state === "pass" ? "Passed" : check.state === "issue" ? "Needs improvement" : "Unknown",
										)}
									/>
								</summary>
								<p className="mt-2 break-words font-mono text-xs text-muted-foreground">{check.evidence}</p>
								<p className="mt-1.5 text-sm text-muted-foreground">{t(check.suggestion)}</p>
							</details>
						))}
					</div>
					{result.aeo && <AeoMatrices aeo={result.aeo} />}
				</>
			)}
		</section>
	);
}

function AeoSummaryStrip({ aeo }: { aeo: AeoSignals }) {
	const t = useT();
	const cards = [
		[t("SSR visible text"), t("{count} chars", { count: aeo.ssr.textChars.toLocaleString() })],
		[t("JSON-LD types"), aeo.ssr.jsonLdTypes.length ? aeo.ssr.jsonLdTypes.join(", ") : "—"],
		[
			"/llms.txt",
			aeo.llmsTxt.found ? `HTTP 200 · ${aeo.llmsTxt.bytes.toLocaleString()} B` : `HTTP ${aeo.llmsTxt.status || "—"}`,
		],
		[
			"/llms-full.txt",
			aeo.llmsFullTxt.found
				? `HTTP 200 · ${aeo.llmsFullTxt.bytes.toLocaleString()} B`
				: `HTTP ${aeo.llmsFullTxt.status || "—"}`,
		],
	] as const;
	return (
		<dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
			{cards.map(([label, value]) => (
				<div key={label} className="rounded-lg border bg-card p-3 min-w-0">
					<dt className="text-xs text-muted-foreground">{label}</dt>
					<dd className="mt-1 truncate font-mono text-xs font-medium">{value}</dd>
				</div>
			))}
		</dl>
	);
}

function AeoMatrices({ aeo }: { aeo: AeoSignals }) {
	const t = useT();
	return (
		<div className="grid gap-4 lg:grid-cols-2">
			{aeo.robotsMatrix.length > 0 && (
				<details open className="rounded-xl border bg-card p-4">
					<summary className="cursor-pointer text-sm font-medium">
						{t("robots.txt AI crawler matrix")} ({aeo.robotsMatrix.length})
					</summary>
					<div className="mt-3 overflow-x-auto">
						<table className="w-full text-left text-xs">
							<thead>
								<tr className="text-muted-foreground">
									<th className="p-1.5">{t("Crawler")}</th>
									<th className="p-1.5">{t("Purpose")}</th>
									<th className="p-1.5">{t("Policy")}</th>
									<th className="p-1.5">{t("Matched rule")}</th>
								</tr>
							</thead>
							<tbody>
								{aeo.robotsMatrix.map((row) => (
									<tr key={row.bot} className="border-t">
										<td className="p-1.5 font-mono">{row.bot}</td>
										<td className="p-1.5">{t(row.role)}</td>
										<td className="p-1.5">
											<StatusPill
												tone={row.allowed ? "good" : row.role === "training" ? "neutral" : "bad"}
												label={t(row.allowed ? "Allowed" : "Blocked")}
											/>
										</td>
										<td className="p-1.5 font-mono text-muted-foreground">{row.matchedAgent}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</details>
			)}
			{aeo.uaMatrix.length > 0 && (
				<details open className="rounded-xl border bg-card p-4">
					<summary className="cursor-pointer text-sm font-medium">
						{t("AI crawler User-Agent probe matrix")} ({aeo.uaMatrix.length})
					</summary>
					<div className="mt-3 overflow-x-auto">
						<table className="w-full text-left text-xs">
							<thead>
								<tr className="text-muted-foreground">
									<th className="p-1.5">{t("Crawler")}</th>
									<th className="p-1.5">{t("HTTP status")}</th>
									<th className="p-1.5">{t("Bytes")}</th>
									<th className="p-1.5">{t("Challenge")}</th>
								</tr>
							</thead>
							<tbody>
								{aeo.uaMatrix.map((row) => (
									<UaProbeRow key={row.bot} row={row} />
								))}
							</tbody>
						</table>
					</div>
				</details>
			)}
		</div>
	);
}

function UaProbeRow({ row }: { row: AeoSignals["uaMatrix"][number] }) {
	const t = useT();
	const statusTone = row.error ? "neutral" : row.status === 200 ? "good" : "bad";
	const challengeTone = row.error ? "neutral" : row.challenge ? "bad" : "good";
	const challengeLabel = row.error ? "Unknown" : row.challenge ? "Detected" : "None";
	return (
		<tr className="border-t">
			<td className="p-1.5 font-mono">{row.bot}</td>
			<td className="p-1.5 tabular-nums">
				<StatusPill tone={statusTone} label={row.error ? t("Unreachable") : String(row.status)} />
			</td>
			<td className="p-1.5 tabular-nums">{row.bytes.toLocaleString()}</td>
			<td className="p-1.5">
				<StatusPill tone={challengeTone} label={t(challengeLabel)} />
			</td>
		</tr>
	);
}
