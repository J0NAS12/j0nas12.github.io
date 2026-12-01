import html
import json
import re
from datetime import datetime, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urljoin, urlparse
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo


BASE_URL = "http://mobil.szkt.hu"
STOP_NAME = "Széchenyi tér"
STOP_AREAS = {
    "1989": STOP_NAME,
    "9510": "Széchenyi tér (Kelemen utca)",
}
OUTPUT = Path("public/data/szkt-departures.json")
TIME_ZONE = ZoneInfo("Europe/Budapest")
TIME_PATTERN = re.compile(r"\b(\d{1,2}:\d{2})\b")


class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "a":
            href = dict(attrs).get("href")
            if href:
                self.links.append(html.unescape(href))


def fetch_page(url):
    request = Request(url, headers={"User-Agent": "SzegedMenetrend/1.0"})
    with urlopen(request, timeout=30) as response:
        if response.status != 200:
            raise RuntimeError(f"SZKT returned HTTP {response.status} for {url}")
        return response.read().decode("utf-8", errors="replace")


def extract_links(page):
    parser = LinkParser()
    parser.feed(page)
    return parser.links


def extract_text(pattern, page, required=True):
    match = re.search(pattern, page, flags=re.IGNORECASE | re.DOTALL)
    if not match:
        if required:
            raise ValueError(f"SZKT response is missing expected content: {pattern}")
        return ""
    text = re.sub(r"<[^>]*>", " ", match.group(1))
    return " ".join(html.unescape(text).split())


def as_departure_time(clock_time, now, previous=None):
    hour, minute = (int(part) for part in clock_time.split(":"))
    departure = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if previous is not None:
        while departure <= previous:
            departure += timedelta(days=1)
    elif departure < now - timedelta(minutes=2):
        departure += timedelta(days=1)
    return departure


def get_route_links():
    line_pages = set()
    for stop_ref in STOP_AREAS:
        stop_url = f"{BASE_URL}/StopArea/StopAreaLineIndex?stopAreaRef={stop_ref}"
        stop_page = fetch_page(stop_url)
        line_pages.update(
            urljoin(BASE_URL, link)
            for link in extract_links(stop_page)
            if link.startswith("/Home/LineStopAreaIndex?")
        )
    line_pages = sorted(line_pages)
    if not line_pages:
        raise ValueError("SZKT returned no routes for the selected Széchenyi tér stops.")

    route_links = set()
    for line_page_url in line_pages:
        line_page = fetch_page(line_page_url)
        for link in extract_links(line_page):
            if not link.startswith("/Home/VehicleJourneyStopPointIndex?"):
                continue
            query = parse_qs(urlparse(link).query)
            if query.get("stopAreaId", [""])[0] in STOP_AREAS:
                route_links.add(urljoin(BASE_URL, link))

    if not route_links:
        raise ValueError("SZKT returned no route directions for the selected Széchenyi tér stops.")
    return sorted(route_links)


def get_route_departures(route_url, now):
    page = fetch_page(route_url)
    query = parse_qs(urlparse(route_url).query)
    stop_ref = query["stopAreaId"][0]
    line = query["lineCode"][0]
    mode = query["lineType"][0]
    destination = extract_text(
        r'<div\s+id="direction-station"[^>]*>.*?<div\s+class="name"[^>]*>(.*?)</div>',
        page,
    )
    next_time = extract_text(r'<td\s+class="next"[^>]*>(.*?)</td>', page, required=False)
    if not TIME_PATTERN.search(next_time):
        return []

    delay = extract_text(r'<td\s+class="delay"[^>]*>(.*?)</td>', page, required=False)
    more_table = extract_text(r'<table\s+id="time-more"[^>]*>(.*?)</table>', page, required=False)
    times = [TIME_PATTERN.search(next_time).group(1)]
    times.extend(TIME_PATTERN.findall(more_table))

    departures = []
    previous = None
    for index, clock_time in enumerate(times):
        departure_time = as_departure_time(clock_time, now, previous)
        previous = departure_time
        departures.append({
            "line": line,
            "mode": mode,
            "destination": destination,
            "stop": STOP_AREAS[stop_ref],
            "departureAt": departure_time.isoformat(timespec="minutes"),
            "isRealtime": index == 0,
            "status": delay if index == 0 and delay else (
                "Valós idejű becslés" if index == 0 else "Menetrend szerint"
            ),
        })
    return departures


def main():
    now = datetime.now(TIME_ZONE).replace(second=0, microsecond=0)
    departures = []
    route_links = get_route_links()
    for route_url in route_links:
        departures.extend(get_route_departures(route_url, now))

    departures = [
        departure for departure in departures
        if datetime.fromisoformat(departure["departureAt"]) >= now
    ]
    departures.sort(key=lambda departure: departure["departureAt"])
    departures = departures[:10]
    if not departures:
        raise ValueError("SZKT returned no upcoming departures for the selected Széchenyi tér stops.")

    snapshot = {
        "stop": STOP_NAME,
        "source": BASE_URL,
        "fetchedAt": now.isoformat(timespec="seconds"),
        "refreshIntervalMinutes": 5,
        "departures": departures,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Saved {len(departures)} departures from {len(route_links)} SZKT route directions to {OUTPUT}.")


if __name__ == "__main__":
    main()
