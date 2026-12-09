from datetime import datetime, timezone
from statistics import median
from typing import Callable

from compete_ai.db import Database
from compete_ai.llm import analyze_competitors
from compete_ai.oxylabs_client import (
    MAX_COMPETITOR_SCRAPES,
    scrape_multiple_products,
    scrape_product_details,
    search_competitors,
    validate_asin,
    validate_domain,
    validate_geo,
)

ProgressCallback = Callable[[str, str, float], None]


class RefreshCooldownError(Exception):
    """Raised when force_refresh is requested before the cooldown expires."""

    def __init__(self, retry_after: int):
        self.retry_after = retry_after
        super().__init__(
            f"Please wait {retry_after}s before forcing a live refresh for this ASIN."
        )


def _emit(on_progress: ProgressCallback | None, step: str, message: str, progress: float) -> None:
    if on_progress:
        on_progress(step, message, max(0.0, min(1.0, progress)))


def _seconds_since_update(record: dict | None) -> float | None:
    if not record:
        return None
    ts = record.get("updated_at") or record.get("created_at")
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(ts)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return (datetime.now(timezone.utc) - dt).total_seconds()
    except ValueError:
        return None


def scrape_and_store_product(
    asin: str,
    geo_location: str = "",
    domain: str = "com",
    db: Database | None = None,
    on_progress: ProgressCallback | None = None,
) -> dict:
    valid_asin = validate_asin(asin)
    valid_domain = validate_domain(domain)
    valid_geo = validate_geo(geo_location)

    _emit(on_progress, "scraping_product", f"Scraping target product {valid_asin} on amazon.{valid_domain}...", 0.15)
    data = scrape_product_details(valid_asin, valid_geo, valid_domain)

    store = db or Database()
    store.upsert_product(data)
    _emit(on_progress, "scraping_product", f"Saved target product: {data.get('title') or valid_asin}", 0.25)
    return data


def fetch_and_store_competitors(
    parent_asin: str,
    domain: str = "com",
    geo_location: str = "",
    pages: int = 1,
    max_competitors: int = 5,
    db: Database | None = None,
    on_progress: ProgressCallback | None = None,
) -> list[dict]:
    valid_asin = validate_asin(parent_asin)
    valid_domain = validate_domain(domain)
    valid_geo = validate_geo(geo_location)
    cap = max(1, min(int(max_competitors), MAX_COMPETITOR_SCRAPES))

    store = db or Database()
    parent = store.get_product(valid_asin, valid_domain)
    if not parent:
        return []

    search_domain = validate_domain(parent.get("amazon_domain") or valid_domain)
    search_geo = validate_geo(parent.get("geolocation") or valid_geo)

    search_categories = []
    if isinstance(parent.get("categories"), list):
        search_categories.extend(c for c in parent["categories"] if c)
    if isinstance(parent.get("category_path"), list):
        search_categories.extend(c for c in parent["category_path"] if c)

    candidates = search_competitors(
        query_title=parent.get("title") or valid_asin,
        domain=search_domain,
        categories=search_categories,
        pages=pages,
        geo_location=search_geo,
        exclude_asin=valid_asin,
        max_results=cap * 2,
        on_progress=on_progress,
    )

    candidate_asins: list[str] = []
    seen = {valid_asin}
    for item in candidates:
        comp_asin = item.get("asin")
        if comp_asin and comp_asin not in seen:
            seen.add(comp_asin)
            candidate_asins.append(comp_asin)
        if len(candidate_asins) >= cap:
            break

    if not candidate_asins:
        return []

    scraped = scrape_multiple_products(
        candidate_asins,
        geo_location=search_geo,
        domain=search_domain,
        max_items=cap,
        on_progress=on_progress,
    )

    stored_competitors: list[dict] = []
    for comp in scraped:
        comp["parent_asin"] = valid_asin
        comp["amazon_domain"] = search_domain
        store.upsert_product(comp)
        stored_competitors.append(comp)

    return stored_competitors


def compute_market_metrics(product: dict, competitors: list[dict]) -> dict:
    prices = [
        float(c["price"])
        for c in competitors
        if isinstance(c.get("price"), (int, float)) and c["price"] > 0
    ]
    ratings = [
        float(c["rating"])
        for c in competitors
        if isinstance(c.get("rating"), (int, float)) and 0 <= c["rating"] <= 5
    ]

    avg_price = round(sum(prices) / len(prices), 2) if prices else None
    min_price = round(min(prices), 2) if prices else None
    max_price = round(max(prices), 2) if prices else None
    median_price = round(median(prices), 2) if prices else None
    avg_rating = round(sum(ratings) / len(ratings), 2) if ratings else None

    target_price = product.get("price") if isinstance(product.get("price"), (int, float)) else None
    target_rating = product.get("rating") if isinstance(product.get("rating"), (int, float)) else None

    price_delta_pct = None
    if target_price is not None and avg_price and avg_price > 0:
        price_delta_pct = round(((target_price - avg_price) / avg_price) * 100, 1)

    rating_delta = None
    if target_rating is not None and avg_rating is not None:
        rating_delta = round(target_rating - avg_rating, 2)

    return {
        "competitor_count": len(competitors),
        "priced_competitor_count": len(prices),
        "avg_price": avg_price,
        "min_price": min_price,
        "max_price": max_price,
        "median_price": median_price,
        "price_delta_pct": price_delta_pct,
        "avg_rating": avg_rating,
        "rating_delta": rating_delta,
    }


def run_full_analysis(
    asin: str,
    domain: str = "com",
    geo_location: str = "",
    max_competitors: int = 5,
    force_refresh: bool = False,
    db: Database | None = None,
    on_progress: ProgressCallback | None = None,
    cache_ttl_seconds: int = 21600,
    refresh_cooldown_seconds: int = 60,
) -> dict:
    valid_asin = validate_asin(asin)
    valid_domain = validate_domain(domain)
    valid_geo = validate_geo(geo_location)
    cap = max(1, min(int(max_competitors), MAX_COMPETITOR_SCRAPES))

    store = db or Database()
    cached_product = store.get_product(valid_asin, valid_domain)
    cached_competitors = store.get_competitors(valid_asin, valid_domain)
    cached_analysis = store.get_analysis(valid_asin, valid_domain)

    if force_refresh and cached_product:
        age = _seconds_since_update(cached_product)
        if age is not None and age < refresh_cooldown_seconds:
            raise RefreshCooldownError(max(1, int(refresh_cooldown_seconds - age)))

    if (
        not force_refresh
        and cached_product
        and store.is_fresh(cached_product, ttl_seconds=cache_ttl_seconds)
        and cached_analysis
        and store.is_fresh(cached_analysis, ttl_seconds=cache_ttl_seconds)
    ):
        _emit(on_progress, "completed", "Loaded cached product & competitor analysis.", 1.0)
        return {
            "product": cached_product,
            "competitors": cached_competitors,
            "metrics": compute_market_metrics(cached_product, cached_competitors),
            "analysis": cached_analysis.get("analysis"),
            "cached": True,
        }

    # If scraping already succeeded recently but LLM analysis failed/missing, reuse fresh scraped data
    if (
        not force_refresh
        and cached_product
        and store.is_fresh(cached_product, ttl_seconds=cache_ttl_seconds)
        and cached_competitors
        and not cached_analysis
    ):
        _emit(on_progress, "analyzing", "Generating Gemini competitive strategy playbook from cached scrape...", 0.88)
        analysis = analyze_competitors(valid_asin, domain=valid_domain, db=store)
        store.save_analysis(valid_asin, valid_domain, analysis)
        metrics = compute_market_metrics(cached_product, cached_competitors)
        _emit(on_progress, "completed", "Competitive analysis complete.", 1.0)
        return {
            "product": cached_product,
            "competitors": cached_competitors,
            "metrics": metrics,
            "analysis": analysis,
            "cached": False,
        }

    product = scrape_and_store_product(
        valid_asin,
        geo_location=valid_geo,
        domain=valid_domain,
        db=store,
        on_progress=on_progress,
    )
    competitors = fetch_and_store_competitors(
        valid_asin,
        domain=valid_domain,
        geo_location=valid_geo,
        pages=1,
        max_competitors=cap,
        db=store,
        on_progress=on_progress,
    )

    _emit(on_progress, "analyzing", "Generating Gemini competitive strategy playbook...", 0.88)
    analysis = analyze_competitors(valid_asin, domain=valid_domain, db=store)
    store.save_analysis(valid_asin, valid_domain, analysis)

    metrics = compute_market_metrics(product, competitors)
    _emit(on_progress, "completed", "Competitive analysis complete.", 1.0)
    return {
        "product": product,
        "competitors": competitors,
        "metrics": metrics,
        "analysis": analysis,
        "cached": False,
    }
