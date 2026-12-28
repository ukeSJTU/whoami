# Whoami

See the public IP address, network, and connection details Cloudflare sees when you make a request. Open the [live demo](https://whoami.ukehome.top), copy the report as JSON, or get just your IP from a terminal.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/ukeSJTU/whoami)

```sh
curl -fsS https://whoami.ukehome.top/api/v1/ip
```

![Whoami showing a sample IPv4 address, network, approximate location, Cloudflare data center, HTTP and TLS versions, and request timing](docs/connection.png)

The screenshot uses fictional data. If you connect through a VPN or proxy, you may see its exit address and location. **API round trip** measures how long the browser took to fetch and parse the report. It includes server processing time.

## Deploy your own

Whoami runs as a single Cloudflare Worker with Static Assets. It needs no database, API keys, Worker secrets, or third-party lookup service. The UI is plain HTML, CSS, and JavaScript. The TypeScript Worker has no runtime package dependencies.

Use the [Deploy to Cloudflare button](https://deploy.workers.cloudflare.com/?url=https://github.com/ukeSJTU/whoami) above to create a copy in your Git account. Choose a Worker name, review the settings, and deploy. The default configuration serves the app on your `workers.dev` subdomain. The page uses its own origin for the API and terminal example.

### Deploy from a terminal

Use Node.js 24 and npm. Check the Worker name in [wrangler.jsonc](wrangler.jsonc) before deploying. Choose an unused name if you already have a Worker called `whoami`.

```sh
git clone https://github.com/ukeSJTU/whoami.git
cd whoami
npm ci --ignore-scripts
npm run check
npx wrangler login
npm run deploy
```

Use the URL printed by Wrangler to check all three endpoints and their privacy headers. The check prints a pass message without displaying your IP.

```sh
npm run verify -- https://whoami.YOUR-SUBDOMAIN.workers.dev
```

For your own hostname, follow Cloudflare's [Custom Domains guide](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/). Specify the domain in your deployment configuration and set `workers_dev` to `false` if you only want that hostname to serve the app.

## HTTP API

All three endpoints accept `GET` and `HEAD`. Responses include `Cache-Control: private, no-store, max-age=0`. Browser clients should call the API from the same origin. The Worker does not enable CORS.

| Path | Response |
| --- | --- |
| `/api/v1/ip` | Plain-text IPv4 or IPv6 address followed by a newline. Returns `503` with `IP unavailable` if the address is missing. |
| `/api/v1/request` | JSON report for this request. Unavailable metadata fields are `null`. |
| `/healthz` | JSON health check. A healthy Worker returns HTTP `200` and `status` set to `ok`. |

### Example report

```sh
curl -fsS https://whoami.ukehome.top/api/v1/request
```

```json
{
  "edge": {
    "colo": "PDX",
    "httpProtocol": "HTTP/3",
    "tlsCipher": "AEAD-AES128-GCM-SHA256",
    "tlsVersion": "TLSv1.3"
  },
  "ip": "203.0.113.42",
  "ipVersion": 4,
  "location": {
    "city": "Portland",
    "country": "US",
    "region": "Oregon",
    "timezone": "America/Los_Angeles"
  },
  "network": {
    "asn": 64496,
    "organization": "Example Network"
  },
  "request": {
    "observedAt": "2026-09-23T08:30:00.000Z",
    "rayId": "example-PDX"
  }
}
```

`edge.colo` identifies the Cloudflare data center that handled the request. `location` is an estimate based on the client IP. The network's autonomous system number (ASN) identifies the network announcing the address. `observedAt` is a UTC timestamp.

## Privacy

The Worker reads `CF-Connecting-IP`, `CF-Ray`, and selected fields from `request.cf`. It returns only the fields shown above. It never echoes arbitrary request headers, cookies, or query parameters.

- The application stores no reports and writes no request logs. It sets no cookies and loads no third-party scripts, fonts, or analytics.
- Cloudflare processes requests and may collect operational data. The included configuration disables Workers observability. Individual deployments, including the live demo, can have different logging and tracing settings.
- A copied report contains your public IP, approximate location, and request identifier. Redact these before sharing a report or screenshot publicly.

## Development

After installing dependencies, run `npm run dev` and open the local URL printed by Wrangler. Local requests can show loopback addresses or simulated metadata. Use a deployed Worker to check real network details.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Generate local Worker types and type-check the Worker and tests. |
| `npm test` | Run Vitest in the Workers runtime. |
| `npm run build:check` | Bundle the Worker and check static assets with a Wrangler dry run. |
| `npm run check` | Run all three checks and audit dependencies for high or critical vulnerabilities. |

[GitHub Actions](.github/workflows/ci.yml) runs these checks on pull requests and pushes to `main`. The workflow has read-only repository access and no deployment credentials.

### Continuous deployment

For a new deployment, connect your repository to [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/). If you used the button, check the existing build settings first. Use the repository root, match the Worker name in `wrangler.jsonc`, and select `main` as the production branch. Set the build command to `npm run check` and the deploy command to `npm run deploy`. Disable non-production builds if you do not need previews.

Workers Builds starts independently of GitHub Actions. Require the CI check before merging into `main` and keep the build command in place so a failed check stops deployment. Use one deployment workflow per Worker. After deploying, run `npm run verify -- <origin>` against the live URL. If a release fails, [roll back to a known working version](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/rollbacks/) and fix or revert the change in Git.

## License

[MIT](LICENSE)
