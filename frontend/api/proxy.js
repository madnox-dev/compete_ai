const DEFAULT_BACKEND_URL = "https://competeai-one.vercel.app";

export default async function handler(req, res) {
  const backendBase = (process.env.BACKEND_URL || DEFAULT_BACKEND_URL).replace(/\/$/, "");
  const parsed = new URL(req.url || "/api/health", "http://localhost");

  let forwardPath;
  if (parsed.searchParams.has("__path")) {
    const subPath = (parsed.searchParams.get("__path") || "").replace(/^\/+/, "");
    parsed.searchParams.delete("__path");
    const qs = parsed.searchParams.toString();
    forwardPath = `/api/${subPath}${qs ? `?${qs}` : ""}`;
  } else {
    forwardPath = `${parsed.pathname}${parsed.search}`;
  }

  const targetUrl = `${backendBase}${forwardPath.startsWith("/") ? forwardPath : `/${forwardPath}`}`;

  const headers = {
    "Content-Type": req.headers["content-type"] || "application/json",
  };
  if (process.env.APP_ACCESS_TOKEN) {
    headers["X-API-Key"] = process.env.APP_ACCESS_TOKEN;
  }

  let body;
  if (req.method !== "GET" && req.method !== "HEAD") {
    if (typeof req.body === "string" || Buffer.isBuffer(req.body)) {
      body = req.body;
    } else if (req.body !== undefined) {
      body = JSON.stringify(req.body);
    }
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body,
    });

    const contentType = upstream.headers.get("content-type") || "application/json";
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) {
      res.setHeader("Retry-After", retryAfter);
    }
    res.setHeader("Content-Type", contentType);
    const text = await upstream.text();
    return res.status(upstream.status).send(text);
  } catch {
    return res.status(502).json({ detail: "Upstream backend service unavailable." });
  }
}
