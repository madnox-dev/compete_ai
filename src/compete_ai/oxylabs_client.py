import math
import os
import re
import time
from typing import Callable

import requests
from dotenv import load_dotenv

load_dotenv()

OXYLABS_BASE_URL = "https://webapi.oxylabs.io/v1/scrape"
ALLOWED_DOMAINS = (
    "com",
    "in",
    "ae",
    "co.uk",
    "ca",
    "de",
    "fr",
    "it",
    "es",
    "com.au",
    "co.jp",
)
ASIN_PATTERN = re.compile(r"^[A-Z0-9]{10}$")
GEO_PATTERN = re.compile(r"^[A-Za-z0-9\s\-]{2,12}$")
CATEGORY_ID_PATTERN = re.compile(r"^\d{1,20}$")
ALLOWED_SORT_BY = ("featured", "price_asc", "price_desc", "avg_rating")

REQUEST_TIMEOUT_SECONDS = 25
MAX_RETRIES = 2
MAX_SEARCH_PAGES = 2
MAX_SEARCH_CALLS_PER_RUN = 4
MAX_COMPETITOR_SCRAPES = 8

ProgressCallback = Callable[[str, str, float], None]


def validate_asin(asin: str) -> str:
    cleaned = (asin or "").strip().upper()
    if not ASIN_PATTERN.match(cleaned):
        raise ValueError("Invalid ASIN format. Expected a 10-character alphanumeric code (e.g. B0CXSE23DW).")
    return cleaned


def validate_domain(domain: str | None) -> str:
    cleaned = (domain or "com").strip().lower()
    if cleaned not in ALLOWED_DOMAINS:
        raise ValueError("Unsupported Amazon domain.")
    return cleaned


def validate_sort_by(sort_by: str | None) -> str:
    cleaned = (sort_by or "featured").strip().lower()
    if cleaned not in ALLOWED_SORT_BY:
        raise ValueError("Unsupported sort option.")
    return cleaned


def validate_category_id(category_id: str | None) -> str | None:
    if category_id is None:
        return None
    cleaned = str(category_id).strip()
    if not cleaned:
        return None
    if not CATEGORY_ID_PATTERN.match(cleaned):
        raise ValueError("Invalid category ID format.")
    return cleaned


def validate_geo(geo_location: str | None) -> str:
    cleaned = (geo_location or "").strip()
    if cleaned and not GEO_PATTERN.match(cleaned):
        raise ValueError("Invalid Zip/Postal Code format.")
    return cleaned


def parse_price(value) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        num = float(value)
        return round(num, 2) if math.isfinite(num) and num >= 0 else None
    if isinstance(value, str):
        cleaned = re.sub(r"[^\d.,]", "", value).replace(",", "")
        if not cleaned:
            return None
        try:
            num = float(cleaned)
            return round(num, 2) if math.isfinite(num) and num >= 0 else None
        except ValueError:
            return None
    return None


def parse_rating(value) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        num = float(value)
        return round(num, 2) if math.isfinite(num) and 0.0 <= num <= 5.0 else None
    if isinstance(value, str):
        match = re.search(r"(\d+(?:\.\d+)?)", value)
        if not match:
            return None
        try:
            num = float(match.group(1))
            return round(num, 2) if math.isfinite(num) and 0.0 <= num <= 5.0 else None
        except ValueError:
            return None
    return None


def _emit(on_progress: ProgressCallback | None, step: str, message: str, progress: float) -> None:
    if on_progress:
        on_progress(step, message, max(0.0, min(1.0, progress)))


def extract_content(payload):
    if isinstance(payload, dict):
        if "results" in payload and isinstance(payload["results"], list) and payload["results"]:
            first = payload["results"][0]
            if isinstance(first, dict):
                if "json" in first:
                    return first["json"] or {}
                if "content" in first:
                    return first["content"] or {}
        if "json" in payload:
            return payload.get("json") or {}
        if "content" in payload:
            return payload.get("content") or {}

    return payload if isinstance(payload, dict) else {}


def post_query(payload: dict, endpoint: str = "amazon/product") -> dict:
    if not os.getenv("OXYLABS_API_KEY"):
        load_dotenv(override=True)

    api_key = os.getenv("OXYLABS_API_KEY")
    if not api_key:
        raise ValueError(
            "Oxylabs API key is missing. Set OXYLABS_API_KEY in your .env file."
        )

    url = f"{OXYLABS_BASE_URL}/{endpoint.lstrip('/')}"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    last_exc: Exception | None = None
    for attempt in range(MAX_RETRIES + 1):
        try:
            response = requests.post(
                url,
                headers=headers,
                json=payload,
                timeout=REQUEST_TIMEOUT_SECONDS,
            )
            if response.status_code == 401:
                raise requests.HTTPError(
                    "401 Unauthorized from Oxylabs Web API. Check OXYLABS_API_KEY.",
                    response=response,
                )
            if response.status_code == 402:
                raise requests.HTTPError(
                    "402 Payment Required from Oxylabs Web API. Quota or balance exhausted.",
                    response=response,
                )
            if response.status_code in (429,) or response.status_code >= 500:
                if attempt < MAX_RETRIES:
                    time.sleep(1.0 * (2**attempt))
                    continue
            response.raise_for_status()
            return response.json()
        except (requests.Timeout, requests.ConnectionError) as exc:
            last_exc = exc
            if attempt < MAX_RETRIES:
                time.sleep(1.0 * (2**attempt))
                continue
            raise requests.RequestException(
                "Oxylabs Web API request timed out or failed to connect."
            ) from exc

    if last_exc:
        raise last_exc
    raise RuntimeError("Oxylabs Web API request failed unexpectedly.")


def normalize_product(content) -> dict:
    if not isinstance(content, dict):
        content = {}

    raw_path = content.get("category_path")
    category_path = []
    if isinstance(raw_path, list):
        category_path = [str(cat).strip() for cat in raw_path if cat and str(cat).strip()]

    raw_categories = content.get("category") or content.get("categories") or []
    if isinstance(raw_categories, str):
        categories = [raw_categories.strip()] if raw_categories.strip() else []
    elif isinstance(raw_categories, list):
        categories = raw_categories
    else:
        categories = []

    images = content.get("images")
    buybox = content.get("buybox")
    overview = content.get("product_overview")

    return {
        "asin": content.get("asin"),
        "url": content.get("url"),
        "brand": content.get("brand"),
        "price": parse_price(content.get("price")),
        "stock": content.get("stock") or content.get("stock_level") or content.get("availability"),
        "title": content.get("title"),
        "rating": parse_rating(content.get("rating")),
        "reviews_count": content.get("reviews_count"),
        "images": images if isinstance(images, list) else [],
        "categories": categories,
        "category_path": category_path,
        "currency": content.get("currency"),
        "buybox": buybox if isinstance(buybox, list) else [],
        "product_overview": overview if isinstance(overview, list) else [],
    }


def scrape_product_details(asin: str, geo_location: str = "", domain: str = "com") -> dict:
    valid_asin = validate_asin(asin)
    valid_domain = validate_domain(domain)
    valid_geo = validate_geo(geo_location)

    payload = {
        "query": valid_asin,
        "domain": valid_domain,
        "output": ["json"],
    }
    if valid_geo:
        payload["location"] = valid_geo

    raw = post_query(payload, endpoint="amazon/product")
    content = extract_content(raw)
    normalized = normalize_product(content)
    if not normalized.get("asin"):
        normalized["asin"] = valid_asin

    normalized["amazon_domain"] = valid_domain
    normalized["geolocation"] = valid_geo
    return normalized


def clean_name(title: str | None) -> str:
    if not title or not isinstance(title, str):
        return ""
    cleaned = title
    if "-" in cleaned:
        cleaned = cleaned.split("-")[0]
    if "|" in cleaned:
        cleaned = cleaned.split("|")[0]
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:120]


def extract_search_results(content) -> list[dict]:
    items: list[dict] = []
    if not isinstance(content, dict):
        return items

    results = content.get("results")
    if isinstance(results, dict):
        organic = results.get("organic")
        paid = results.get("paid")
        if isinstance(organic, list):
            items.extend(organic)
        if isinstance(paid, list):
            items.extend(paid)
    elif isinstance(results, list):
        items.extend(results)
    elif isinstance(content.get("products"), list):
        items.extend(content["products"])

    return [item for item in items if isinstance(item, dict)]


def normalize_search_results(item: dict) -> dict | None:
    if not isinstance(item, dict):
        return None
    raw_asin = item.get("asin") or item.get("product_asin")
    asin = str(raw_asin).strip().upper() if raw_asin else None
    title = item.get("title")
    if not (asin or title):
        return None

    return {
        "asin": asin,
        "title": title,
        "category": item.get("category"),
        "price": parse_price(item.get("price")),
        "rating": parse_rating(item.get("rating")),
    }


def _extract_numeric_category_id(categories) -> str | None:
    if not categories:
        return None
    for cat in categories:
        if isinstance(cat, dict):
            cid = cat.get("id") or cat.get("category_id") or cat.get("ladder")
            if cid and str(cid).isdigit():
                return str(cid)
        elif isinstance(cat, str) and CATEGORY_ID_PATTERN.match(cat.strip()):
            return cat.strip()
    return None


def search_competitors(
    query_title: str,
    domain: str = "com",
    categories=None,
    pages: int = 1,
    geo_location: str = "",
    exclude_asin: str | None = None,
    max_results: int = 15,
    on_progress: ProgressCallback | None = None,
) -> list[dict]:
    valid_domain = validate_domain(domain)
    valid_geo = validate_geo(geo_location)
    search_title = clean_name(query_title)
    if not search_title:
        return []

    bounded_pages = max(1, min(int(pages), MAX_SEARCH_PAGES))
    excluded = exclude_asin.strip().upper() if exclude_asin else None
    category_id = _extract_numeric_category_id(categories)

    results: list[dict] = []
    seen_asins: set[str] = set()
    strategies = ("featured", "avg_rating")

    _emit(on_progress, "searching_competitors", f"Searching Amazon.{valid_domain} for '{search_title}'...", 0.30)

    calls_made = 0
    for sort_by in strategies:
        for page in range(1, bounded_pages + 1):
            if calls_made >= MAX_SEARCH_CALLS_PER_RUN or len(results) >= max_results:
                break

            payload = {
                "query": search_title,
                "domain": valid_domain,
                "start_page": page,
                "pages": 1,
                "sort_by": validate_sort_by(sort_by),
                "output": ["json"],
            }
            if valid_geo:
                payload["location"] = valid_geo
            valid_cat_id = validate_category_id(category_id)
            if valid_cat_id:
                payload["category_id"] = valid_cat_id

            calls_made += 1
            try:
                content = extract_content(post_query(payload, endpoint="amazon/search"))
            except requests.HTTPError as exc:
                status = exc.response.status_code if exc.response is not None else None
                if status in (401, 402):
                    raise
                if results:
                    break
                if sort_by == strategies[-1] and page == bounded_pages:
                    raise
                continue
            except Exception:
                if results:
                    break
                if sort_by == strategies[-1] and page == bounded_pages:
                    raise
                continue
            items = extract_search_results(content)

            for item in items:
                normalized = normalize_search_results(item)
                if not normalized or not normalized.get("asin"):
                    continue
                asin = normalized["asin"]
                if not ASIN_PATTERN.match(asin):
                    continue
                if excluded and asin == excluded:
                    continue
                if asin not in seen_asins:
                    seen_asins.add(asin)
                    results.append(normalized)
                    if len(results) >= max_results:
                        break

            time.sleep(0.1)

    _emit(on_progress, "searching_competitors", f"Found {len(results)} unique competitor ASINs.", 0.45)
    return results


def scrape_multiple_products(
    asins: list[str],
    geo_location: str = "",
    domain: str = "com",
    max_items: int = 5,
    on_progress: ProgressCallback | None = None,
) -> list[dict]:
    valid_domain = validate_domain(domain)
    valid_geo = validate_geo(geo_location)
    cap = max(1, min(int(max_items), MAX_COMPETITOR_SCRAPES))

    unique_asins: list[str] = []
    seen: set[str] = set()
    for raw_asin in asins:
        try:
            a = validate_asin(raw_asin)
        except ValueError:
            continue
        if a not in seen:
            seen.add(a)
            unique_asins.append(a)
        if len(unique_asins) >= cap:
            break

    products: list[dict] = []
    total = len(unique_asins)
    if total == 0:
        return products

    for idx, asin in enumerate(unique_asins, 1):
        pct = 0.45 + 0.35 * (idx / total)
        _emit(on_progress, "scraping_competitors", f"Scraping competitor {idx}/{total}: {asin}", pct)
        try:
            product = scrape_product_details(asin, valid_geo, valid_domain)
            products.append(product)
        except Exception:
            continue
        time.sleep(0.1)

    _emit(
        on_progress,
        "scraping_competitors",
        f"Scraped {len(products)}/{total} competitors successfully.",
        0.80,
    )
    return products
