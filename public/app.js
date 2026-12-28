const elements = {
  actionFeedback: document.querySelector("#action-feedback"),
  card: document.querySelector("#connection-card"),
  colo: document.querySelector("#colo"),
  copyIp: document.querySelector("#copy-ip"),
  copyJson: document.querySelector("#copy-json"),
  ip: document.querySelector("#ip-address"),
  ipCommand: document.querySelector("#ip-command"),
  ipVersion: document.querySelector("#ip-version"),
  location: document.querySelector("#location"),
  network: document.querySelector("#network"),
  observedAt: document.querySelector("#observed-at"),
  protocol: document.querySelector("#protocol"),
  roundTrip: document.querySelector("#round-trip"),
};

// Cached pages from earlier releases may not have the command element.
if (elements.ipCommand) {
  elements.ipCommand.textContent = `curl ${window.location.origin}/api/v1/ip`;
}

let currentPayload = null;

function display(value, fallback = "Unavailable") {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function joined(values) {
  const present = values.filter((value) => typeof value === "string" && value.length > 0);
  return present.length > 0 ? present.join(", ") : "Unavailable";
}

function observedTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

async function copyValue(value, successMessage) {
  try {
    await navigator.clipboard.writeText(value);
    elements.actionFeedback.textContent = successMessage;
  } catch {
    elements.actionFeedback.textContent = "Copy failed";
  }
  window.setTimeout(() => {
    elements.actionFeedback.textContent = "";
  }, 1800);
}

elements.copyIp.addEventListener("click", () => {
  if (currentPayload?.ip) {
    void copyValue(currentPayload.ip, "IP copied");
  }
});

elements.copyJson.addEventListener("click", () => {
  if (currentPayload) {
    void copyValue(JSON.stringify(currentPayload, null, 2), "JSON copied");
  }
});

async function loadConnection() {
  const startedAt = performance.now();
  try {
    const response = await fetch("/api/v1/request", {
      cache: "no-store",
      credentials: "omit",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error("Request failed");
    }

    const payload = await response.json();
    currentPayload = payload;
    const elapsed = Math.max(1, Math.round(performance.now() - startedAt));
    const asn = typeof payload.network.asn === "number" ? `AS${payload.network.asn}` : null;

    elements.ip.textContent = display(payload.ip);
    elements.ip.classList.remove("loading-line");
    elements.ipVersion.textContent = payload.ipVersion ? `IPv${payload.ipVersion}` : "Unknown";
    elements.network.textContent = joined([asn, payload.network.organization]);
    elements.location.textContent = joined([payload.location.city, payload.location.region, payload.location.country]);
    elements.colo.textContent = display(payload.edge.colo);
    elements.protocol.textContent = joined([payload.edge.httpProtocol, payload.edge.tlsVersion]);
    elements.roundTrip.textContent = `${elapsed} ms`;
    elements.observedAt.textContent = observedTime(payload.request.observedAt);
    elements.copyIp.disabled = !payload.ip;
    elements.copyJson.disabled = false;
    elements.card.setAttribute("aria-busy", "false");
  } catch {
    elements.ip.textContent = "Unable to inspect this connection";
    elements.ip.classList.remove("loading-line");
    elements.ipVersion.textContent = "Offline";
    elements.card.setAttribute("aria-busy", "false");
  }
}

void loadConnection();
