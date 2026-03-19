import pytest
from services.restaurant import filter_restaurants


def make_restaurant(name, cuisine_type, rating, cost, distance):
    return {
        "name": name, "type": cuisine_type, "rating": rating,
        "cost": cost, "distance": distance, "lng": 116.0, "lat": 39.0, "address": "test",
    }


def test_filter_by_cuisine():
    restaurants = [
        make_restaurant("A", "餐饮服务;火锅", 4.5, 100, 0.5),
        make_restaurant("B", "餐饮服务;川菜", 4.0, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, cuisine="火锅")
    assert len(result) == 1
    assert result[0]["name"] == "A"


def test_filter_by_min_rating():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, 100, 0.5),
        make_restaurant("B", "川菜", 3.0, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, min_rating=4.0)
    assert len(result) == 1


def test_filter_by_max_price():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, 150, 0.5),
        make_restaurant("B", "川菜", 4.0, 60, 0.3),
    ]
    result = filter_restaurants(restaurants, max_price=100)
    assert len(result) == 1
    assert result[0]["name"] == "B"


def test_filter_by_max_distance():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, 100, 2.0),
        make_restaurant("B", "川菜", 4.0, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, max_distance_km=1.0)
    assert len(result) == 1


def test_sort_by_rating_desc():
    restaurants = [
        make_restaurant("A", "火锅", 3.5, 100, 0.5),
        make_restaurant("B", "川菜", 4.8, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, sort_by="rating")
    assert result[0]["name"] == "B"


def test_none_cost_not_excluded():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, None, 0.5),
    ]
    result = filter_restaurants(restaurants, max_price=100)
    assert len(result) == 1
