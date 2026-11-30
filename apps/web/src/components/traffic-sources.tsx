import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { BingPanel } from "@/components/bing-panel";
import { CloudflarePanel } from "@/components/cloudflare-panel";
import { GoogleConnection } from "@/components/google-connection";
import { GscPanel } from "@/components/gsc-panel";
import { SourceConnectionStrip } from "@/components/status-badges";
import { TrafficPanel } from "@/components/traffic-panel";
import { useBrandId } from "@/hooks/use-brand-id";
import { useBrandParams } from "@/hooks/use-route-params";
import { useT } from "@/lib/i18n";
import {
	connectBingFn,
	connectCloudflareFn,
	connectGoogleFn,
	disconnectBingFn,
	disconnectCloudflareFn,
	disconnectGaFn,
	disconnectGscFn,
	getGaPropertiesFn,
	getGscPropertiesFn,
	getTrafficFn,
	importCrawlsFn,
	inspectGscUrlFn,
	syncBingFn,
	syncCloudflareFn,
	syncGaFn,
	syncGscFn,
} from "@/server/traffic-fn";

function authorizationError(status?: string) {
	if (status === "error") return "Google authorization could not be completed. Connect again.";
	if (status === "denied") return "Google authorization was cancelled. No connection was changed.";
	return "";
}
function retryGoogleProperties(failureCount: number, error: Error) {
	// GSC and GA share a credential lock while their property lists load together.
	return failureCount < 3 && error.message === "This connection is busy. Try again shortly.";
}
export function TrafficSources({
	settingsOnly = false,
	view = "traffic",
	result,
	gscResult,
	googleResult,
}: {
	settingsOnly?: boolean;
	view?: "traffic" | "gsc";
	result?: string;
	gscResult?: string;
	googleResult?: string;
}) {
	const params = useBrandParams();
	const { showGsc, showGa } = sourceViews(settingsOnly, view);
	const brandId = useBrandId(),
		t = useT(),
		client = useQueryClient();
	const [ignoreCallback, setIgnoreCallback] = useState(false);
	const [busy, setBusy] = useState(false),
		[error, setError] = useState("");
	const key = ["traffic", brandId];
	const query = useQuery({ queryKey: key, queryFn: () => getTrafficFn({ data: { brandId } }) });
	const properties = useQuery({
		queryKey: ["ga-properties", brandId],
		queryFn: () => getGaPropertiesFn({ data: { brandId } }),
		enabled: Boolean(settingsOnly && needsGaProperty(query.data)),
		retry: retryGoogleProperties,
		retryDelay: (attempt) => 1000 * 2 ** attempt,
	});
	const gscProperties = useQuery({
		queryKey: ["gsc-properties", brandId],
		queryFn: () => getGscPropertiesFn({ data: { brandId } }),
		enabled: Boolean(settingsOnly && query.data?.gsc?.connected),
		retry: retryGoogleProperties,
		retryDelay: (attempt) => 1000 * 2 ** attempt,
	});
	async function act(work: () => Promise<unknown>) {
		setBusy(true);
		setIgnoreCallback(true);
		setError("");
		try {
			await work();
			await client.invalidateQueries({ queryKey: key });
			await client.invalidateQueries({ queryKey: ["ga-properties", brandId] });
			await client.invalidateQueries({ queryKey: ["gsc-properties", brandId] });
		} catch (e) {
			setError(e instanceof Error ? e.message : "Could not update this data source. Try again.");
		} finally {
			setBusy(false);
		}
	}
	if (query.isPending) return <p>{t("Loading...")}</p>;
	if (!query.data)
		return (
			<p role="alert" className="text-destructive">
				{t("Could not load traffic sources. Refresh and try again.")}
			</p>
		);
	const callbackError = authorizationErrors(googleResult, result, gscResult);
	const connect = () =>
		act(async () => {
			const { url } = await connectGoogleFn({ data: { brandId, destination: settingsOnly ? "brand" : "traffic" } });
			window.location.assign(url);
		});
	const displayError = connectionError(
		error,
		showGa ? properties.error : null,
		showGsc ? gscProperties.error : null,
		ignoreCallback ? "" : callbackError,
	);
	const handleImport = (file: File, format: "auto" | "combined" | "json" | "jsonl") =>
		act(async () => {
			if (file.size > 10 * 1024 * 1024) throw new Error("Log input limit is 10 MiB.");
			const resolved = format === "auto" && /\.(jsonl|ndjson)$/i.test(file.name) ? "jsonl" : format;
			await importCrawlsFn({ data: { brandId, content: await file.text(), format: resolved } });
		});
	return (
		<>
			<TrafficHeader
				settingsOnly={settingsOnly}
				data={query.data}
				busy={busy}
				onConnect={connect}
				partial={!ignoreCallback && googleResult === "partial"}
			/>
			{displayError && (
				<p role="alert" className="mb-4 rounded-lg border border-destructive/30 p-3 text-sm text-destructive">
					{t(displayError)}
				</p>
			)}
			<SearchEnginePanels
				showGsc={showGsc}
				settingsOnly={settingsOnly}
				brandId={brandId}
				data={query.data}
				gscProperties={gscProperties}
				busy={busy}
				onConnect={connect}
				act={act}
			/>
			<TrafficSourcePanels
				showGa={showGa}
				settingsOnly={settingsOnly}
				params={params}
				brandId={brandId}
				data={query.data}
				properties={properties.data ?? []}
				busy={busy}
				onConnect={connect}
				onImport={handleImport}
				act={act}
			/>
			{settingsOnly && <TrafficFooterLinks params={params} />}
		</>
	);
}

function SearchEnginePanels({
	showGsc,
	settingsOnly,
	brandId,
	data,
	gscProperties,
	busy,
	onConnect,
	act,
}: {
	showGsc: boolean;
	settingsOnly: boolean;
	brandId: string;
	data: Awaited<ReturnType<typeof getTrafficFn>>;
	gscProperties: { data?: Array<{ siteUrl: string }>; isLoading: boolean; isError: boolean };
	busy: boolean;
	onConnect: () => void;
	act: (work: () => Promise<unknown>) => Promise<void>;
}) {
	if (!showGsc) return null;
	return (
		<>
			{shouldShowGsc(showGsc, settingsOnly, data) && (
				<GscPanel
					settingsOnly={settingsOnly}
					showConnect={false}
					data={data}
					properties={gscProperties.data ?? []}
					propertiesLoading={gscProperties.isLoading}
					propertiesFailed={gscProperties.isError}
					busy={busy}
					onConnect={onConnect}
					onSync={(property) => act(() => syncGscFn({ data: { brandId, property } }))}
					onDisconnect={() => act(() => disconnectGscFn({ data: { brandId } }))}
					onInspectUrl={(url) => inspectGscUrlFn({ data: { brandId, url } })}
				/>
			)}
			<BingPanel
				settingsOnly={settingsOnly}
				data={data}
				busy={busy}
				onConnect={(apiKey, siteUrl) => act(() => connectBingFn({ data: { brandId, apiKey, siteUrl } }))}
				onSync={() => act(() => syncBingFn({ data: { brandId } }))}
				onDisconnect={() => act(() => disconnectBingFn({ data: { brandId } }))}
			/>
		</>
	);
}

function TrafficSourcePanels({
	showGa,
	settingsOnly,
	params,
	brandId,
	data,
	properties,
	busy,
	onConnect,
	onImport,
	act,
}: {
	showGa: boolean;
	settingsOnly: boolean;
	params: ReturnType<typeof useBrandParams>;
	brandId: string;
	data: Awaited<ReturnType<typeof getTrafficFn>>;
	properties: Array<{ id: string; name: string }>;
	busy: boolean;
	onConnect: () => void;
	onImport: (file: File, format: "auto" | "combined" | "json" | "jsonl") => Promise<void>;
	act: (work: () => Promise<unknown>) => Promise<void>;
}) {
	const t = useT();
	if (!showGa) return null;
	const headerActions = settingsOnly ? undefined : (
		<Link
			to="/app/org/$org/brand/$brand/settings/brand"
			params={params}
			hash="sources"
			className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
		>
			{t("Manage data sources")}
		</Link>
	);
	const cloudflarePanel = (
		<CloudflarePanel
			settingsOnly={settingsOnly}
			data={data}
			busy={busy}
			onConnect={(token, zoneName, days) =>
				act(() => connectCloudflareFn({ data: { brandId, token, zoneName, days } }))
			}
			onSync={(days) => act(() => syncCloudflareFn({ data: { brandId, days } }))}
			onDisconnect={() => act(() => disconnectCloudflareFn({ data: { brandId } }))}
		/>
	);
	const trafficPanel = (
		<TrafficPanel
			settingsOnly={settingsOnly}
			showConnect={false}
			headerActions={headerActions}
			data={data}
			properties={properties}
			busy={busy}
			error=""
			onConnect={onConnect}
			onSync={(propertyId) => act(() => syncGaFn({ data: { brandId, propertyId } }))}
			onDisconnect={() => act(() => disconnectGaFn({ data: { brandId } }))}
			onImport={onImport}
		/>
	);
	if (settingsOnly) {
		return (
			<>
				{cloudflarePanel}
				{trafficPanel}
			</>
		);
	}
	return (
		<div className="space-y-6">
			{trafficPanel}
			{cloudflarePanel}
		</div>
	);
}

function TrafficHeader({
	settingsOnly,
	data,
	busy,
	onConnect,
	partial,
}: {
	settingsOnly: boolean;
	data: Awaited<ReturnType<typeof getTrafficFn>>;
	busy: boolean;
	onConnect: () => void;
	partial: boolean;
}) {
	if (!settingsOnly) return null;
	return (
		<>
			<SourceConnectionStrip data={data} />
			<GoogleConnection data={data} busy={busy} onConnect={onConnect} partial={partial} />
		</>
	);
}

function TrafficFooterLinks({ params }: { params: ReturnType<typeof useBrandParams> }) {
	const t = useT();
	return (
		<div className="mt-4 flex flex-wrap gap-4 text-sm">
			<Link className="underline underline-offset-4" to="/app/org/$org/brand/$brand/search-console" params={params}>
				{t("View search performance")}
			</Link>
			<Link
				className="underline underline-offset-4"
				to="/app/org/$org/brand/$brand/traffic"
				search={{}}
				params={params}
			>
				{t("View AI traffic")}
			</Link>
		</div>
	);
}

function needsGaProperty(data: Awaited<ReturnType<typeof getTrafficFn>> | undefined) {
	return data?.ga?.connected && !data.ga.config?.property;
}
function connectionError(error: string, ga: Error | null, gsc: Error | null, callback: string) {
	return error || ga?.message || gsc?.message || callback;
}

function sourceViews(settingsOnly: boolean, view: "traffic" | "gsc") {
	return { showGsc: settingsOnly || view === "gsc", showGa: settingsOnly || view === "traffic" };
}
function shouldShowGsc(show: boolean, settingsOnly: boolean, data: Awaited<ReturnType<typeof getTrafficFn>>) {
	return show && (!settingsOnly || data.gsc?.connected);
}

function authorizationErrors(...statuses: Array<string | undefined>) {
	return statuses.map(authorizationError).find(Boolean) ?? "";
}
