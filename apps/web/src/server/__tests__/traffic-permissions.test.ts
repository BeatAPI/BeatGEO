import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
	auth: vi.fn(),
	read: vi.fn(),
	sync: vi.fn(),
	disconnect: vi.fn(),
	importLog: vi.fn(),
	properties: vi.fn(),
	gscSync: vi.fn(),
	gscInspect: vi.fn(),
	gscDisconnect: vi.fn(),
	gscProperties: vi.fn(),
	cfConnect: vi.fn(),
	cfSync: vi.fn(),
	cfDisconnect: vi.fn(),
	bingConnect: vi.fn(),
	bingSync: vi.fn(),
	bingDisconnect: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
	createServerFn: () => ({ validator: () => ({ handler: (fn: unknown) => fn }) }),
}));
vi.mock("@tanstack/react-start/server", () => ({ setCookie: vi.fn() }));
vi.mock("@/lib/auth/helpers", () => ({ requireBrandSession: m.auth }));
vi.mock("../traffic-core", () => ({
	readTraffic: m.read,
	syncGa: m.sync,
	disconnectGa: m.disconnect,
	gaProperties: m.properties,
	importCrawlTraffic: m.importLog,
	trafficReturnTo: vi.fn(),
	syncGsc: m.gscSync,
	inspectGscPage: m.gscInspect,
	disconnectGsc: m.gscDisconnect,
	gscProperties: m.gscProperties,
	connectCloudflare: m.cfConnect,
	syncCloudflare: m.cfSync,
	disconnectCloudflare: m.cfDisconnect,
	connectBing: m.bingConnect,
	syncBing: m.bingSync,
	disconnectBing: m.bingDisconnect,
}));

import {
	connectBingFn,
	connectCloudflareFn,
	connectGaFn,
	connectGoogleFn,
	connectGscFn,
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
} from "../traffic-fn";

beforeEach(() => {
	vi.clearAllMocks();
	m.auth.mockRejectedValue(new Error("Forbidden"));
});
it.each([
	getTrafficFn,
	getGaPropertiesFn,
	syncGaFn,
	disconnectGaFn,
	importCrawlsFn,
	connectGoogleFn,
	connectGaFn,
	connectGscFn,
	getGscPropertiesFn,
	syncGscFn,
	inspectGscUrlFn,
	disconnectGscFn,
	connectCloudflareFn,
	syncCloudflareFn,
	disconnectCloudflareFn,
	connectBingFn,
	syncBingFn,
	disconnectBingFn,
])("checks brand access before reading data, storing credentials or making Google requests", async (fn) => {
	await expect(
		fn({
			data: {
				brandId: "other-brand",
				content: "private-log",
				format: "auto",
				url: "https://example.com/",
				token: "secret",
				apiKey: "secret",
			},
		} as never),
	).rejects.toThrow("Forbidden");
	for (const call of [
		m.read,
		m.sync,
		m.disconnect,
		m.importLog,
		m.properties,
		m.gscSync,
		m.gscInspect,
		m.gscDisconnect,
		m.gscProperties,
		m.cfConnect,
		m.cfSync,
		m.cfDisconnect,
		m.bingConnect,
		m.bingSync,
		m.bingDisconnect,
	])
		expect(call).not.toHaveBeenCalled();
});
