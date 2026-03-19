def filter_restaurants(
    restaurants: list[dict],
    cuisine: str | None = None,
    min_rating: float | None = None,
    max_price: float | None = None,
    max_distance_km: float | None = None,
    sort_by: str = "distance",
) -> list[dict]:
    filtered = []
    for r in restaurants:
        if cuisine and cuisine not in r.get("type", ""):
            continue
        if min_rating and r.get("rating") is not None and r["rating"] < min_rating:
            continue
        if max_price and r.get("cost") is not None and r["cost"] > max_price:
            continue
        if max_distance_km and r.get("distance", 0) > max_distance_km:
            continue
        filtered.append(r)

    if sort_by == "rating":
        filtered.sort(key=lambda x: x.get("rating") or 0, reverse=True)
    elif sort_by == "price":
        filtered.sort(key=lambda x: x.get("cost") or float("inf"))
    else:
        filtered.sort(key=lambda x: x.get("distance") or 0)

    return filtered
