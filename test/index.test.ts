import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";

import worker from "../src/index";

describe("whoami routes", () => {
  it("serves the static network card with hardened headers", async () => {
    const response = await env.ASSETS.fetch("https://whoami.example/");
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
    expect(await response.text()).toContain("Your connection,");
  });

  it("returns a healthy dynamic endpoint", async () => {
    const response = await worker.fetch(new Request("https://whoami.example/healthz"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    await expect(response.json()).resolves.toEqual({ service: "whoami", status: "ok" });
  });

  it("does not reflect sensitive request headers", async () => {
    const response = await worker.fetch(
      new Request("https://whoami.example/api/v1/request", {
        headers: {
          Authorization: "Bearer should-not-appear",
          Cookie: "session=should-not-appear",
        },
      }),
    );
    const text = await response.text();
    expect(response.status).toBe(200);
    expect(text).not.toContain("should-not-appear");
    expect(text).not.toContain("authorization");
    expect(text).not.toContain("cookie");
  });

  it("removes the body from HEAD responses", async () => {
    const response = await worker.fetch(
      new Request("https://whoami.example/healthz", {
        method: "HEAD",
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
  });

  it("rejects unsupported methods", async () => {
    const response = await worker.fetch(
      new Request("https://whoami.example/api/v1/request", {
        method: "POST",
      }),
    );
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, HEAD");
  });

  it("returns a generic 404 for unknown API paths", async () => {
    const response = await worker.fetch(new Request("https://whoami.example/api/v1/missing"));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({ error: "Not found" });
  });
});

describe("client address", () => {
  it.each(["203.0.113.42", "2001:db8::42"])("returns %s as plain text with a newline", async (ip) => {
    const response = await worker.fetch(
      new Request("https://whoami.example/api/v1/ip", {
        headers: { "CF-Connecting-IP": ip, "X-Forwarded-For": "192.0.2.1" },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/plain");
    expect(await response.text()).toBe(ip + "\n");
  });

  it("does not fall back to forwarded headers when Cloudflare supplies no address", async () => {
    const response = await worker.fetch(
      new Request("https://whoami.example/api/v1/ip", {
        headers: { "X-Forwarded-For": "192.0.2.1" },
      }),
    );
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("IP unavailable\n");
  });
});

describe("API privacy", () => {
  it.each(["/api/v1/ip", "/api/v1/request", "/healthz"])("protects %s", async (path) => {
    const response = await worker.fetch(
      new Request(new URL(path, "https://whoami.example"), {
        headers: { Origin: "https://other.example", "CF-Connecting-IP": "192.0.2.1" },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(response.headers.has("Access-Control-Allow-Origin")).toBe(false);
    expect(response.headers.has("Set-Cookie")).toBe(false);
  });
});
