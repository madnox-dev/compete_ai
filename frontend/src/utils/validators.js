export const DOMAIN_OPTIONS = [
  { value: "in", label: "amazon.in", flag: "IN", currency: "₹" },
  { value: "com", label: "amazon.com", flag: "US", currency: "$" },
  { value: "ae", label: "amazon.ae", flag: "AE", currency: "AED " },
  { value: "co.uk", label: "amazon.co.uk", flag: "UK", currency: "£" },
  { value: "ca", label: "amazon.ca", flag: "CA", currency: "CA$" },
  { value: "de", label: "amazon.de", flag: "DE", currency: "€" },
  { value: "fr", label: "amazon.fr", flag: "FR", currency: "€" },
  { value: "it", label: "amazon.it", flag: "IT", currency: "€" },
  { value: "es", label: "amazon.es", flag: "ES", currency: "€" },
  { value: "com.au", label: "amazon.com.au", flag: "AU", currency: "A$" },
  { value: "co.jp", label: "amazon.co.jp", flag: "JP", currency: "¥" },
];

const ALLOWED_DOMAIN_SET = new Set(DOMAIN_OPTIONS.map((d) => d.value));
const ASIN_REGEX = /^[A-Z0-9]{10}$/;
const AMAZON_HOST_REGEX =
  /^(?:www\.|smile\.)?amazon\.(com|in|ae|co\.uk|ca|de|fr|it|es|com\.au|co\.jp)$/i;
const AMAZON_PATH_ASIN_REGEX = /\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?#]|$)/i;

export function extractAsinAndDomain(rawInput) {
  const text = (rawInput || "").trim();
  if (!text || text.length > 500) {
    return { error: "Enter a valid 10-character ASIN or an https:// Amazon product URL." };
  }

  if (text.includes(":") || text.includes("/") || text.includes(".")) {
    if (!text.toLowerCase().startsWith("https://")) {
      return { error: "Only official https:// Amazon product URLs or 10-character ASINs are supported." };
    }
    try {
      const url = new URL(text);
      if (url.protocol !== "https:" || url.username || url.password || url.port || url.host.includes("@")) {
        return { error: "Invalid Amazon URL format." };
      }
      const host = url.hostname.toLowerCase().replace(/\.$/, "");
      if (host === "localhost" || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
        return { error: "Only official Amazon product URLs are supported." };
      }
      const hostMatch = host.match(AMAZON_HOST_REGEX);
      if (!hostMatch) {
        return { error: "Only official Amazon product URLs are supported." };
      }
      const pathMatch = url.pathname.match(AMAZON_PATH_ASIN_REGEX);
      if (!pathMatch) {
        return { error: "Could not find a valid 10-character ASIN in that Amazon URL." };
      }
      const detectedDomain = hostMatch[1].toLowerCase();
      return {
        asin: pathMatch[1].toUpperCase(),
        domain: ALLOWED_DOMAIN_SET.has(detectedDomain) ? detectedDomain : null,
      };
    } catch {
      return { error: "Invalid Amazon URL format." };
    }
  }

  const upper = text.toUpperCase();
  if (!ASIN_REGEX.test(upper)) {
    return { error: "ASIN must be 10 alphanumeric characters." };
  }
  return { asin: upper, domain: null };
}

export function safeExternalUrl(url) {
  if (!url || typeof url !== "string") return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getCurrencyPrefix(currency, domain = "com") {
  if (currency && typeof currency === "string") {
    const trimmed = currency.trim();
    if (trimmed.length <= 4) return trimmed === "USD" ? "$" : trimmed === "INR" ? "₹" : `${trimmed} `;
  }
  const match = DOMAIN_OPTIONS.find((d) => d.value === domain);
  return match ? match.currency : "$";
}

export function formatMoney(price, currency, domain = "com") {
  if (price === null || price === undefined || Number.isNaN(Number(price))) {
    return "N/A";
  }
  const prefix = getCurrencyPrefix(currency, domain);
  return `${prefix}${Number(price).toFixed(2)}`;
}

export function buildMarkdownReport(bundle) {
  if (!bundle?.product) return "";
  const { product, competitors = [], metrics = {}, analysis = {} } = bundle;
  const lines = [
    `# Amazon Competitor Analysis: ${product.title || product.asin}`,
    `- **ASIN:** ${product.asin}`,
    `- **Marketplace:** amazon.${product.amazon_domain || "com"}`,
    `- **Price:** ${formatMoney(product.price, product.currency, product.amazon_domain)}`,
    `- **Rating:** ${product.rating ?? "N/A"}`,
    `- **Competitors Analyzed:** ${competitors.length}`,
    `- **Market Avg Price:** ${formatMoney(metrics.avg_price, product.currency, product.amazon_domain)}`,
    "",
    `## Positioning Verdict: ${analysis.positioning_label || "N/A"}`,
    analysis.summary || "",
    "",
    analysis.positioning || "",
    "",
    "## Competitors",
    ...competitors.map(
      (c) =>
        `- **${c.asin}** — ${c.title || "Untitled"} | Price: ${formatMoney(c.price, c.currency || product.currency, product.amazon_domain)} | Rating: ${c.rating ?? "N/A"}`
    ),
    "",
    "## Recommendations",
    ...(analysis.recommendations || []).map((r) => `- ${r}`),
  ];
  return lines.join("\n");
}

export function downloadTextFile(filename, content, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}
