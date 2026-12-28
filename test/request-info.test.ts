import { describe, expect, it } from "vitest";

import { buildConnectionInfo, type ConnectionSource } from "../src/request-info";

const observedAt = new Date("2026-09-23T08:30:00.000Z");

function source(overrides: Partial<ConnectionSource> = {}): ConnectionSource {
  return {
    asn: 4837,
    city: "Shanghai",
    colo: "LAX",
    country: "CN",
    httpProtocol: "HTTP/3",
    ip: "2001:db8::1",
    organization: "China Unicom",
    rayId: "abc123-LAX",
    region: "Shanghai",
    timezone: "Asia/Shanghai",
    tlsCipher: "AEAD-AES128-GCM-SHA256",
    tlsVersion: "TLSv1.3",
    ...overrides,
  };
}

describe("buildConnectionInfo", () => {
  it("returns the allowlisted connection fields", () => {
    expect(buildConnectionInfo(source(), observedAt)).toEqual({
      edge: {
        colo: "LAX",
        httpProtocol: "HTTP/3",
        tlsCipher: "AEAD-AES128-GCM-SHA256",
        tlsVersion: "TLSv1.3",
      },
      ip: "2001:db8::1",
      ipVersion: 6,
      location: {
        city: "Shanghai",
        country: "CN",
        region: "Shanghai",
        timezone: "Asia/Shanghai",
      },
      network: {
        asn: 4837,
        organization: "China Unicom",
      },
      request: {
        observedAt: "2026-09-23T08:30:00.000Z",
        rayId: "abc123-LAX",
      },
    });
  });

  it("identifies IPv4", () => {
    expect(buildConnectionInfo(source({ ip: "203.0.113.12" }), observedAt).ipVersion).toBe(4);
  });

  it("rejects malformed or oversized values", () => {
    const result = buildConnectionInfo(
      source({
        asn: -1,
        ip: "not-an-ip",
        organization: "x".repeat(161),
      }),
      observedAt,
    );
    expect(result.ip).toBeNull();
    expect(result.ipVersion).toBeNull();
    expect(result.network.asn).toBeNull();
    expect(result.network.organization).toBeNull();
  });

  it("handles missing Cloudflare metadata", () => {
    const result = buildConnectionInfo(
      source({
        asn: undefined,
        city: undefined,
        colo: undefined,
        country: undefined,
        httpProtocol: undefined,
        ip: null,
        organization: undefined,
        rayId: null,
        region: undefined,
        timezone: undefined,
        tlsCipher: undefined,
        tlsVersion: undefined,
      }),
      observedAt,
    );
    expect(result.ip).toBeNull();
    expect(result.edge.colo).toBeNull();
    expect(result.location.city).toBeNull();
  });
});
