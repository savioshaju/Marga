"""Audit services.json against government pages. Does not replace reviewed answers."""
import argparse
import concurrent.futures
import json
from pathlib import Path
from urllib.parse import urlsplit

import requests
from bs4 import BeautifulSoup

parser = argparse.ArgumentParser()
parser.add_argument("--snapshot", action="store_true", help="Use local source snapshots")
args = parser.parse_args()
records = json.loads(Path("lib/sources/services.json").read_text(encoding="utf8"))
cache = Path(".language-data/official")


def source_key(record):
    return record["id"].removesuffix("-fact") if record["district"] else record["id"].rsplit("_", 1)[0]


def verify(pair):
    url, group = pair
    parsed = urlsplit(url)
    assert parsed.scheme == "https" and parsed.hostname.endswith((".nic.in", ".gov.in"))
    if args.snapshot:
        content = (cache / source_key(group[0])).read_bytes()
    else:
        try:
            response = requests.get(url, timeout=25, allow_redirects=False)
            if response.status_code != 200:
                return [url]
            content = response.content
        except requests.RequestException:
            return [url]
    page = BeautifulSoup(content, "html.parser")
    text = " ".join(page.get_text(" ", strip=True).split())
    links = [(a.get_text(strip=True), a["href"].strip()) for a in page.select("a[href]")]
    errors = []
    for record in group:
        assertion, sep, host = record["evidence"].partition(" → ")
        if not sep:
            ok = assertion in text
        else:
            ok = host.endswith((".nic.in", ".gov.in")) and any(
                urlsplit(href).hostname == host
                and (not record["target"] or record["target"] == href)
                and (label == assertion if not record["district"] else
                     page.h1 and page.h1.get_text(strip=True) == assertion)
                for label, href in links
            )
        if not ok:
            errors.append(record["id"])
    return errors


groups = {}
for record in records:
    groups.setdefault(record["url"], []).append(record)
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    failed = [item for errors in pool.map(verify, groups.items()) for item in errors]
if failed:
    raise SystemExit(f"Needs review: {failed}")
print(f"Matched {len(records)} records on {len(groups)} source pages.")
