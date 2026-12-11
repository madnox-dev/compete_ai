const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function buildHeaders(extra = {}) {
  const headers = { ...extra };
  const token = import.meta.env.VITE_APP_ACCESS_TOKEN;
  if (token) {
    headers["X-API-Key"] = token;
  }
  return headers;
}

async function parseJsonOrThrow(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    let message;
    if (response.status === 401) {
      message = "Access denied (401). Missing or invalid access token.";
    } else if (response.status === 422) {
      message = "Invalid input (422). Enter a valid 10-character ASIN or https:// Amazon URL.";
    } else if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      const waitNote = retryAfter ? ` Please wait ${retryAfter}s before trying again.` : " Please wait and try again.";
      message = `Rate limit reached (429).${waitNote}`;
    } else if (response.status === 503) {
      message = "Service temporarily unavailable or daily quota reached (503). Please try again later.";
    } else {
      const detail = data?.detail || data?.message || `Request failed (${response.status})`;
      message = Array.isArray(detail) ? detail.map((d) => d.msg).join("; ") : String(detail);
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`, { headers: buildHeaders() });
  return parseJsonOrThrow(res);
}

export async function fetchHistory() {
  const res = await fetch(`${API_BASE}/api/products`, { headers: buildHeaders() });
  return parseJsonOrThrow(res);
}

export async function fetchCachedProduct(asin, domain) {
  const params = domain ? `?domain=${encodeURIComponent(domain)}` : "";
  const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(asin)}${params}`, {
    headers: buildHeaders(),
  });
  return parseJsonOrThrow(res);
}

export async function startAnalysis(payload) {
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: "POST",
    headers: buildHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

export async function fetchJobStatus(jobId) {
  const res = await fetch(`${API_BASE}/api/jobs/${encodeURIComponent(jobId)}`, {
    headers: buildHeaders(),
  });
  return parseJsonOrThrow(res);
}

export function subscribeJobEvents(jobId, { onProgress, onCompleted, onError }) {
  const url = `${API_BASE}/api/jobs/${encodeURIComponent(jobId)}/events`;
  let closed = false;
  let pollTimer = null;

  const startPollingFallback = () => {
    if (closed || pollTimer) return;
    pollTimer = setInterval(async () => {
      if (closed) return;
      try {
        const snap = await fetchJobStatus(jobId);
        onProgress?.({ step: snap.step, message: snap.message, progress: snap.progress });
        if (snap.status === "completed") {
          cleanup();
          onCompleted?.(snap.result);
        } else if (snap.status === "failed") {
          cleanup();
          onError?.(new Error(snap.error || "Analysis failed."));
        }
      } catch (err) {
        cleanup();
        onError?.(err);
      }
    }, 1200);
  };

  let es = null;
  if (typeof EventSource !== "undefined" && !import.meta.env.VITE_APP_ACCESS_TOKEN) {
    es = new EventSource(url);
    es.addEventListener("progress", (e) => {
      try {
        onProgress?.(JSON.parse(e.data));
      } catch {
        // ignore malformed chunk
      }
    });
    es.addEventListener("completed", (e) => {
      try {
        const parsed = JSON.parse(e.data);
        cleanup();
        onCompleted?.(parsed.result);
      } catch (err) {
        cleanup();
        onError?.(err);
      }
    });
    es.addEventListener("error", (e) => {
      if (e?.data) {
        try {
          const parsed = JSON.parse(e.data);
          cleanup();
          onError?.(new Error(parsed.message || "Analysis stream failed."));
          return;
        } catch {
          // fall back to polling
        }
      }
      es?.close();
      es = null;
      startPollingFallback();
    });
  } else {
    startPollingFallback();
  }

  function cleanup() {
    closed = true;
    if (es) {
      es.close();
      es = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  return cleanup;
}
