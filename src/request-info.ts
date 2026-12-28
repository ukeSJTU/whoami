export interface ConnectionSource {
  asn: unknown;
  city: unknown;
  colo: unknown;
  country: unknown;
  httpProtocol: unknown;
  ip: unknown;
  organization: unknown;
  rayId: unknown;
  region: unknown;
  timezone: unknown;
  tlsCipher: unknown;
  tlsVersion: unknown;
}

export interface ConnectionInfo {
  edge: {
    colo: string | null;
    httpProtocol: string | null;
    tlsCipher: string | null;
    tlsVersion: string | null;
  };
  ip: string | null;
  ipVersion: 4 | 6 | null;
  location: {
    city: string | null;
    country: string | null;
    region: string | null;
    timezone: string | null;
  };
  network: {
    asn: number | null;
    organization: string | null;
  };
  request: {
    observedAt: string;
    rayId: string | null;
  };
}

function boundedText(value: unknown, maximumLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= maximumLength ? normalized : null;
}

function clientIp(value: unknown): string | null {
  const normalized = boundedText(value, 64);
  if (normalized === null || !/^[0-9A-Fa-f:.]+$/.test(normalized)) {
    return null;
  }
  return normalized.includes(":") || normalized.includes(".") ? normalized : null;
}

function autonomousSystemNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export function buildConnectionInfo(source: ConnectionSource, observedAt: Date): ConnectionInfo {
  const ip = clientIp(source.ip);
  return {
    edge: {
      colo: boundedText(source.colo, 16),
      httpProtocol: boundedText(source.httpProtocol, 32),
      tlsCipher: boundedText(source.tlsCipher, 128),
      tlsVersion: boundedText(source.tlsVersion, 32),
    },
    ip,
    ipVersion: ip === null ? null : ip.includes(":") ? 6 : 4,
    location: {
      city: boundedText(source.city, 128),
      country: boundedText(source.country, 8),
      region: boundedText(source.region, 128),
      timezone: boundedText(source.timezone, 128),
    },
    network: {
      asn: autonomousSystemNumber(source.asn),
      organization: boundedText(source.organization, 160),
    },
    request: {
      observedAt: observedAt.toISOString(),
      rayId: boundedText(source.rayId, 128),
    },
  };
}
