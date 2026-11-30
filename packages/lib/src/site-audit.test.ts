import { describe, expect, it } from "vitest";
import { isPublicAddress, publicUrl } from "./public-page";
import { auditFailure, evaluateRobotsForBots, inspectHtml, scanSite } from "./site-audit";

const page = {
	url: "https://example.com/",
	status: 200,
	contentType: "text/html",
	robots: "",
	body: "<html><title>Image maker</title><h1>Create images</h1></html>",
};

describe("public website audit boundaries", () => {
	it.each([
		"http://127.0.0.1/",
		"http://2130706433/",
		"http://169.254.169.254/",
		"http://[::1]/",
		"http://[::ffff:127.0.0.1]/",
		"http://localhost/",
		"file:///etc/passwd",
		"https://user:password@example.com/",
		"https://example.com:8443/",
	])("rejects unsafe destinations: %s", (url) => expect(() => publicUrl(url)).toThrow());
	it.each([
		"10.1.1.1",
		"192.168.1.1",
		"172.31.0.1",
		"100.64.0.1",
		"0.0.0.0",
		"224.0.0.1",
		"fe80::1",
		"fc00::1",
		"2001:db8::1",
		"::ffff:10.1.1.1",
	])("rejects reserved DNS results: %s", (address) => expect(isPublicAddress(address)).toBe(false));
	it("allows public addresses and preserves query parameters", () => {
		expect(isPublicAddress("8.8.8.8")).toBe(true);
		expect(isPublicAddress("2606:4700::1111")).toBe(true);
		expect(publicUrl("https://example.com/?lang=zh#section").href).toBe("https://example.com/?lang=zh");
	});
	it("reports observed missing metadata, indexing directives and JSON syntax", () => {
		const checks = inspectHtml({
			...page,
			robots: "noindex",
			body: `${page.body}<script type="application/ld+json">invalid</script>`,
		});
		expect(checks.find((c) => c.id === "title")?.state).toBe("pass");
		for (const id of ["description", "canonical", "indexing", "structured_data"])
			expect(checks.find((c) => c.id === id)?.state).toBe("issue");
	});
	it("does not turn timeouts and protected pages into poor SEO scores", async () => {
		const result = await scanSite("example.com", async () => {
			throw new Error("timeout");
		});
		expect(result).toMatchObject({ passed: 0, evaluated: 0, total: 13 });
		expect(result.checks.every((c) => c.state === "unknown")).toBe(true);
		expect(result.checks[0].suggestion).toContain("timed out");
	});
	it("explains blocked DNS without exposing transport errors", () => {
		expect(auditFailure(new Error("The website resolves to a private or reserved address."))).toContain("proxy DNS");
		expect(auditFailure(new Error("transport failure with private context"))).not.toContain("private context");
	});
	it("distinguishes conventional sitemap absence from unreadable responses", async () => {
		const result = await scanSite("example.com", async (url) =>
			url.endsWith("sitemap.xml")
				? { ...page, url, status: 404 }
				: url.endsWith("robots.txt")
					? { ...page, url, contentType: "text/plain", body: "User-agent: *\nDisallow: /private" }
					: page,
		);
		expect(result.checks.find((c) => c.id === "robots")?.state).toBe("pass");
		expect(result.checks.find((c) => c.id === "sitemap")?.state).toBe("issue");
	});
	it("evaluates robots.txt per AI crawler, detects llms.txt, SSR signals and WAF challenges", async () => {
		const robotsText = [
			"User-agent: *",
			"Allow: /",
			"User-agent: OAI-SearchBot",
			"Disallow: /",
			"User-agent: GPTBot",
			"Disallow: /",
		].join("\n");
		const matrix = evaluateRobotsForBots(robotsText, "/");
		expect(matrix.find((m) => m.bot === "OAI-SearchBot")?.allowed).toBe(false);
		expect(matrix.find((m) => m.bot === "ChatGPT-User")?.allowed).toBe(true);
		expect(matrix.find((m) => m.bot === "GPTBot")?.allowed).toBe(false);

		const richBody = `<html><head><title>API Gateway</title><meta name="description" content="Fast API"><link rel="canonical" href="https://example.com/"><link rel="alternate" hreflang="en" href="https://example.com/"><script type="application/ld+json">{"@context":"https://schema.org","@type":"SoftwareApplication"}</script></head><body><h1>Unified AI API</h1><h2>Pricing</h2><p>${"Developer API documentation and pricing starting at $0.05 per call. ".repeat(6)}</p><code>curl https://api.example.com</code></body></html>`;
		const result = await scanSite("example.com", async (url, options) => {
			if (url.endsWith("/robots.txt"))
				return { url, status: 200, contentType: "text/plain", robots: "", body: robotsText };
			if (url.endsWith("/sitemap.xml"))
				return { url, status: 200, contentType: "application/xml", robots: "", body: "<urlset></urlset>" };
			if (url.endsWith("/llms.txt"))
				return { url, status: 200, contentType: "text/plain", robots: "", body: "# Example\n> API docs" };
			if (url.endsWith("/llms-full.txt")) return { url, status: 404, contentType: "text/plain", robots: "", body: "" };
			if (options?.userAgent?.includes("OAI-SearchBot")) {
				return {
					url,
					status: 403,
					contentType: "text/html",
					robots: "",
					cfMitigated: "challenge",
					body: "<html><title>Just a moment...</title></html>",
				};
			}
			return { url, status: 200, contentType: "text/html", robots: "", body: richBody };
		});

		expect(result.checks.find((c) => c.id === "llms_txt")?.state).toBe("pass");
		expect(result.checks.find((c) => c.id === "ssr_content")?.state).toBe("pass");
		expect(result.checks.find((c) => c.id === "ai_crawlers")?.state).toBe("issue");
		expect(result.checks.find((c) => c.id === "ua_access")?.state).toBe("issue");
		expect(result.aeo?.ssr.jsonLdTypes).toEqual(["SoftwareApplication"]);
		expect(result.aeo?.ssr.hasPrice).toBe(true);
		expect(result.aeo?.ssr.hasCode).toBe(true);
		expect(result.aeo?.uaMatrix.find((u) => u.bot === "OAI-SearchBot")?.challenge).toBe(true);
	});
	it("avoids false challenge detections on normal 200 copy and treats partial UA timeouts as unknown", async () => {
		const normalBody = `<html><head><title>Fast API Docs</title></head><body><h1>API</h1><p>${"Get started in just a moment with our fast developer SDK and documentation. ".repeat(5)}</p></body></html>`;
		const result = await scanSite("example.com", async (url, options) => {
			if (url.endsWith("/robots.txt"))
				return { url, status: 200, contentType: "text/plain", robots: "", body: "User-agent: *\nAllow: /" };
			if (url.endsWith("/sitemap.xml"))
				return { url, status: 200, contentType: "application/xml", robots: "", body: "<urlset></urlset>" };
			if (url.endsWith("/llms.txt") || url.endsWith("/llms-full.txt"))
				return { url, status: 404, contentType: "text/plain", robots: "", body: "" };
			if (options?.userAgent?.toLowerCase().includes("bingbot")) throw new Error("timeout");
			return { url, status: 200, contentType: "text/html", robots: "", body: normalBody };
		});
		expect(result.checks.find((c) => c.id === "ssr_content")?.state).toBe("pass");
		expect(result.aeo?.ssr.challengeDetected).toBe(false);
		expect(result.checks.find((c) => c.id === "ua_access")?.state).toBe("unknown");
	});
});
