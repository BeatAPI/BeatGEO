import { useT } from "@/lib/i18n";
import type { TrafficData } from "@/server/traffic-core";

export type BadgeTone = "good" | "warn" | "bad" | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
	good: "border-emerald-500/25 bg-emerald-500/10 text-emerald-400",
	warn: "border-amber-500/25 bg-amber-500/10 text-amber-300",
	bad: "border-rose-500/25 bg-rose-500/10 text-rose-400",
	neutral: "border-border bg-muted/60 text-muted-foreground",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
	good: "bg-emerald-400",
	warn: "bg-amber-400",
	bad: "bg-rose-400",
	neutral: "bg-muted-foreground/50",
};

export function StatusPill({ tone, label, dot = false }: { tone: BadgeTone; label: string; dot?: boolean }) {
	return (
		<span
			className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
		>
			{dot && <span className={`size-1.5 rounded-full ${DOT_CLASSES[tone]}`} aria-hidden />}
			{label}
		</span>
	);
}

export function deltaTone(value: number | null | undefined, invert = false): BadgeTone {
	if (value === null || value === undefined || value === 0 || Number.isNaN(value)) return "neutral";
	const positiveIsGood = !invert;
	return value > 0 === positiveIsGood ? "good" : "bad";
}

export function DeltaBadge({
	value,
	text,
	invert = false,
}: {
	value: number | null | undefined;
	text: string;
	invert?: boolean;
}) {
	if (!text || text === "—") return <span className="text-muted-foreground">—</span>;
	return <StatusPill tone={deltaTone(value, invert)} label={text} />;
}

export function SourceConnectionStrip({ data }: { data: TrafficData }) {
	const t = useT();
	const items: Array<{ id: string; name: string; connected: boolean }> = [
		{ id: "gsc", name: "GSC", connected: Boolean(data.gsc?.connected) },
		{ id: "ga", name: "GA4", connected: Boolean(data.ga?.connected) },
		{ id: "bing", name: "Bing", connected: Boolean(data.bing?.connected) },
		{ id: "cf", name: "Cloudflare", connected: Boolean(data.cloudflare?.connected) },
	];
	return (
		<div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border bg-card/60 px-4 py-3">
			<span className="mr-1 text-xs font-medium text-muted-foreground">{t("Source status")}</span>
			{items.map((item) => (
				<StatusPill
					key={item.id}
					dot
					tone={item.connected ? "good" : "neutral"}
					label={`${item.name} · ${t(item.connected ? "Connected" : "Not connected")}`}
				/>
			))}
		</div>
	);
}
