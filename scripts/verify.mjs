import { isIP } from "node:net";

function check(condition, message) {
  if (!condition) throw new Error(message);
}

const origin = new URL(process.argv[2]);
check(
  ["http:", "https:"].includes(origin.protocol) && origin.pathname === "/" &&
    !origin.username && !origin.password && !origin.search && !origin.hash,
  "Pass the deployment origin, e.g. npm run verify -- https://whoami.example",
);

async function get(path) {
  const response = await fetch(new URL(path, origin), {
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  check(response.status === 200, `${path} returned HTTP ${response.status}`);
  const headers = response.headers;
  check(headers.get("Cache-Control")?.includes("no-store"), `${path} is missing no-store`);
  check(headers.get("X-Content-Type-Options") === "nosniff", `${path} is missing nosniff`);
  check(!headers.has("Access-Control-Allow-Origin"), `${path} enables CORS`);
  return response;
}

const health = await (await get("/healthz")).json();
check(health.status === "ok" && typeof health.service === "string" && health.service, "Invalid health response");

const info = await (await get("/api/v1/request")).json();
check(
  typeof info.ip === "string" && isIP(info.ip) !== 0 && isIP(info.ip) === info.ipVersion &&
    typeof info.edge?.colo === "string" && info.edge.colo &&
    Number.isFinite(Date.parse(info.request?.observedAt)) &&
    !("authorization" in info) && !("cookie" in info),
  "Invalid connection details",
);

const ip = await get("/api/v1/ip");
check(ip.headers.get("Content-Type")?.startsWith("text/plain"), "Expected a plain-text IP");
check(isIP((await ip.text()).trim()) !== 0, "Invalid IP address");
console.log("Health, connection details, IP, and privacy headers passed.");
