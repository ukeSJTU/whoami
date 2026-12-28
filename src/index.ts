import { buildConnectionInfo, type ConnectionInfo } from "./request-info";

const API_SECURITY_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

function connectionInfo(request: Request): ConnectionInfo {
  const cf = request.cf;
  return buildConnectionInfo(
    {
      asn: cf?.asn,
      city: cf?.city,
      colo: cf?.colo,
      country: cf?.country,
      httpProtocol: cf?.httpProtocol,
      ip: request.headers.get("CF-Connecting-IP"),
      organization: cf?.asOrganization,
      rayId: request.headers.get("CF-Ray"),
      region: cf?.region,
      timezone: cf?.timezone,
      tlsCipher: cf?.tlsCipher,
      tlsVersion: cf?.tlsVersion,
    },
    new Date(),
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: API_SECURITY_HEADERS,
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      ...API_SECURITY_HEADERS,
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}

function withoutBody(response: Response): Response {
  return new Response(null, {
    headers: response.headers,
    status: response.status,
    statusText: response.statusText,
  });
}

function handleGet(request: Request): Response {
  const path = new URL(request.url).pathname;
  if (path === "/healthz") {
    return jsonResponse({ service: "whoami", status: "ok" });
  }

  if (path === "/api/v1/request") {
    return jsonResponse(connectionInfo(request));
  }

  if (path === "/api/v1/ip") {
    const ip = connectionInfo(request).ip;
    return ip === null ? textResponse("IP unavailable\n", 503) : textResponse(`${ip}\n`);
  }

  return jsonResponse({ error: "Not found" }, 404);
}

export default {
  async fetch(request: Request): Promise<Response> {
    const method = request.method.toUpperCase();
    if (method !== "GET" && method !== "HEAD") {
      const response = jsonResponse({ error: "Method not allowed" }, 405);
      response.headers.set("Allow", "GET, HEAD");
      return response;
    }

    try {
      const response = handleGet(request);
      return method === "HEAD" ? withoutBody(response) : response;
    } catch {
      const response = jsonResponse({ error: "Internal server error" }, 500);
      return method === "HEAD" ? withoutBody(response) : response;
    }
  },
} satisfies ExportedHandler<Env>;
