import type { CloudflareBotsSummary } from "@workspace/lib/traffic/cloudflare";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { useState } from "react";
import { FormSelect } from "@/components/form-select";
import { DeltaBadge } from "@/components/status-badges";
import { useLocale, useT } from "@/lib/i18n";
import type { TrafficData } from "@/server/traffic-core";

type Props = {
	settingsOnly?: boolean;
	data: TrafficData;
	busy: boolean;
	onConnect: (token: string, zoneName?: string, days?: number) => void;
	onSync: (days?: number) => void;
	onDisconnect: () => void;
};

function formatDelta(current: number, previous: number) {
	const delta = current - previous;
	const sign = delta > 0 ? "+" : "";
	if (previous <= 0) return `${sign}${delta}`;
	const pct = ((delta / previous) * 100).toFixed(1);
	return `${sign}${delta} (${sign}${pct}%)`;
}

export function CloudflarePanel({ settingsOnly = false, data, busy, onConnect, onSync, onDisconnect }: Props) {
	const t = useT();
	const { locale } = useLocale();
	const [token, setToken] = useState("");
	const [zoneName, setZoneName] = useState(data.cloudflare?.config?.zoneName || data.site);
	const [days, setDays] = useState<string>(String(data.cloudflare?.config?.days ?? 7));
	const summary = data.cloudflare?.snapshot as CloudflareBotsSummary | null;
	const connected = Boolean(data.cloudflare?.connected);
	const num = (v: number) => new Intl.NumberFormat(locale).format(v);

	return (
		<Card className="mb-6">
			<CardHeader>
				<CardTitle>{t("Cloudflare AI crawlers")}</CardTitle>
				<p className="text-sm text-muted-foreground">
					{t("Read declared AI and search crawler traffic directly from Cloudflare GraphQL without exporting logs.")}
				</p>
			</CardHeader>
			<CardContent className="space-y-4 min-w-0">
				{settingsOnly && (
					<div className="space-y-3 max-w-xl">
						<div className="space-y-1.5">
							<Label htmlFor="cf-token">{t("Cloudflare API token (read-only)")}</Label>
							<Input
								id="cf-token"
								type="password"
								autoComplete="off"
								value={token}
								disabled={busy}
								placeholder={connected ? t("Saved encrypted token (enter a new token to replace)") : "cf_..."}
								onChange={(e) => setToken(e.target.value)}
							/>
							<p className="text-xs text-muted-foreground">
								{t("Recommended minimum permissions: Zone:Read, Analytics:Read and Logs:Read for this domain only.")}
							</p>
						</div>
						<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
							<div className="space-y-1.5">
								<Label htmlFor="cf-zone">{t("Zone domain")}</Label>
								<Input
									id="cf-zone"
									value={zoneName}
									disabled={busy}
									placeholder={data.site}
									onChange={(e) => setZoneName(e.target.value)}
								/>
							</div>
							<div className="space-y-1.5">
								<Label htmlFor="cf-days">{t("Window")}</Label>
								<FormSelect
									id="cf-days"
									value={days}
									disabled={busy}
									onValueChange={setDays}
									options={[
										{ value: "7", label: t("Last 7 days") },
										{ value: "14", label: t("Last 14 days") },
									]}
								/>
							</div>
						</div>
						<div className="flex flex-wrap gap-2">
							<Button
								disabled={busy || !token.trim()}
								onClick={() => {
									onConnect(token.trim(), zoneName.trim() || data.site, Number(days));
									setToken("");
								}}
							>
								{t(connected ? "Update & sync Cloudflare" : "Connect Cloudflare")}
							</Button>
							{connected && (
								<>
									<Button variant="outline" disabled={busy} onClick={() => onSync(Number(days))}>
										{t("Refresh crawler data")}
									</Button>
									<Button variant="outline" disabled={busy} onClick={onDisconnect}>
										{t("Disconnect")}
									</Button>
								</>
							)}
						</div>
					</div>
				)}

				{!settingsOnly && !connected && (
					<p className="text-sm text-muted-foreground">
						{t("Connect a read-only Cloudflare API token in Brand settings to monitor AI crawlers automatically.")}
					</p>
				)}

				{!settingsOnly && connected && (
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
						<span className="text-sm">
							{data.cloudflare?.config?.zoneName || data.site} ·{" "}
							{t("UTC {days}-day comparison", { days: summary?.days ?? data.cloudflare?.config?.days ?? Number(days) })}
						</span>
						<div className="flex flex-wrap items-center gap-2">
							<FormSelect
								aria-label={t("Window")}
								className="w-36"
								value={days}
								disabled={busy}
								onValueChange={setDays}
								options={[
									{ value: "7", label: t("Last 7 days") },
									{ value: "14", label: t("Last 14 days") },
								]}
							/>
							<Button variant="outline" disabled={busy} onClick={() => onSync(Number(days))}>
								{t("Refresh crawler data")}
							</Button>
						</div>
					</div>
				)}

				{!settingsOnly && summary && (
					<div className="space-y-4">
						<p className="text-xs text-muted-foreground">
							{summary.windowsUtc.current[0].slice(0, 16).replace("T", " ")} →{" "}
							{summary.windowsUtc.current[1].slice(0, 16).replace("T", " ")} UTC · {t("Read at")}:{" "}
							{new Date(summary.fetchedAt).toLocaleString(locale)}
						</p>
						<dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
							<div className="rounded-lg border p-3 space-y-1.5 min-w-0">
								<dt className="text-xs text-muted-foreground">{t("AI crawler requests")}</dt>
								<dd className="flex flex-wrap items-center justify-between gap-2">
									<span className="text-xl font-medium tabular-nums">{num(summary.totals.aiCurrent)}</span>
									<DeltaBadge
										value={summary.totals.aiCurrent - summary.totals.aiPrevious}
										text={formatDelta(summary.totals.aiCurrent, summary.totals.aiPrevious)}
									/>
								</dd>
							</div>
							<div className="rounded-lg border p-3 space-y-1.5 min-w-0">
								<dt className="text-xs text-muted-foreground">{t("All tracked bots")}</dt>
								<dd className="flex flex-wrap items-center justify-between gap-2">
									<span className="text-xl font-medium tabular-nums">{num(summary.totals.allCurrent)}</span>
									<DeltaBadge
										value={summary.totals.allCurrent - summary.totals.allPrevious}
										text={formatDelta(summary.totals.allCurrent, summary.totals.allPrevious)}
									/>
								</dd>
							</div>
							<div className="rounded-lg border p-3 space-y-1.5 min-w-0">
								<dt className="text-xs text-muted-foreground">{t("AI bots (previous)")}</dt>
								<dd className="text-xl font-medium tabular-nums text-muted-foreground">
									{num(summary.totals.aiPrevious)}
								</dd>
							</div>
							<div className="rounded-lg border p-3 space-y-1.5 min-w-0">
								<dt className="text-xs text-muted-foreground">{t("Active crawler identities")}</dt>
								<dd className="text-xl font-medium tabular-nums">
									{summary.bots.filter((b) => b.current > 0).length} / {summary.bots.length}
								</dd>
							</div>
						</dl>
						<div className="overflow-x-auto rounded-lg border">
							<table className="w-full text-left text-sm">
								<thead className="bg-muted/30">
									<tr>
										{[t("Crawler"), t("Platform"), t("Purpose"), t("Current"), t("Previous"), t("Change")].map(
											(header) => (
												<th key={header} className="px-3 py-2 font-medium whitespace-nowrap">
													{header}
												</th>
											),
										)}
									</tr>
								</thead>
								<tbody>
									{summary.bots.map((bot) => (
										<tr key={bot.name} className="border-t">
											<td className="px-3 py-2 font-mono text-xs">{bot.name}</td>
											<td className="px-3 py-2">{bot.platform}</td>
											<td className="px-3 py-2">{t(bot.purpose)}</td>
											<td className="px-3 py-2 tabular-nums">{num(bot.current)}</td>
											<td className="px-3 py-2 tabular-nums">{num(bot.previous)}</td>
											<td className="px-3 py-2 tabular-nums">
												<DeltaBadge value={bot.delta} text={formatDelta(bot.current, bot.previous)} />
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
						<p className="text-xs text-muted-foreground">
							{t(
								"Counts match User-Agent substrings in UTC via Cloudflare GraphQL. Spoofed User-Agents are included and crawler hits do not prove indexing or answer citations.",
							)}
						</p>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
