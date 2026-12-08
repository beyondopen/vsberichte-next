#!/usr/bin/env python3
"""Find candidate report files in the Wayback Machine.

  python wayback.py list [domain ...] > captures.tsv     all distinct PDF captures per domain
  python wayback.py fetch captures.tsv <dir>              download each listed capture once

`list` without domains walks the authority domains below. Output columns:
timestamp, url, digest (SHA-1, base32, as the archive computes it), length.
"""
import base64
import csv
import hashlib
import http.client
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

DOMAINS = [
    "verfassungsschutz.de", "bmi.bund.de",
    "verfassungsschutz-bw.de", "im.baden-wuerttemberg.de",
    "verfassungsschutz.bayern.de", "stmi.bayern.de",
    "berlin.de/sen/inneres", "berlin.de/sen/inneres/verfassungsschutz",
    "verfassungsschutz.brandenburg.de", "mik.brandenburg.de",
    "verfassungsschutz.bremen.de", "inneres.bremen.de",
    "hamburg.de/verfassungsschutz", "verfassungsschutz.hamburg.de",
    "lfv.hessen.de", "verfassungsschutz.hessen.de", "innen.hessen.de",
    "verfassungsschutz-mv.de", "regierung-mv.de",
    "verfassungsschutz.niedersachsen.de", "mi.niedersachsen.de",
    "im.nrw", "im.nrw.de", "mi.nrw.de", "verfassungsschutz.nrw.de",
    "mdi.rlp.de", "verfassungsschutz.rlp.de", "ism.rlp.de",
    "saarland.de",
    "verfassungsschutz.sachsen.de", "lfv.sachsen.de",
    "mi.sachsen-anhalt.de", "verfassungsschutz.sachsen-anhalt.de",
    "schleswig-holstein.de", "verfassungsschutz.schleswig-holstein.de",
    "verfassungsschutz.thueringen.de", "thueringen.de",
]
REPORT = re.compile(r"verfassungsschutz.?bericht|vsbericht|vs.?bericht|vsb.?\d{4}|lagebild|jahresbericht", re.I)
CDX = "https://web.archive.org/cdx/search/cdx"
AGENT = {"User-Agent": "vsberichte-archive-research"}


def get(url, tries=4):
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=300) as r:
                body = r.read()
            if body.lstrip().startswith(b"<html"):
                raise urllib.error.URLError("archive answered with an HTML error page")
            return body
        except (urllib.error.URLError, http.client.HTTPException, OSError) as e:
            if attempt == tries - 1:
                raise
            print(f"  retry after {e}", file=sys.stderr)
            time.sleep(30 * (attempt + 1))


def captures(target):
    """Distinct PDF captures under a domain (or a domain/path prefix)."""
    domain, _, path = target.partition("/")
    params = {"url": target if path else domain, "matchType": "prefix" if path else "domain",
              "filter": "mimetype:application/pdf", "collapse": "digest",
              "fl": "timestamp,original,digest,length"}
    count = {k: v for k, v in params.items() if k != "fl"}  # with fl the count comes back as "- - - -"
    pages = int(get(f"{CDX}?{urllib.parse.urlencode({**count, 'showNumPages': 'true'})}").decode().strip() or 1)
    rows = []
    for page in range(pages):
        body = get(f"{CDX}?{urllib.parse.urlencode({**params, 'page': page})}").decode()
        rows += [line.split(" ") for line in body.splitlines() if line]
        time.sleep(2)
    return rows


def cmd_list(domains):
    out = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n")
    failed = []
    for domain in domains or DOMAINS:
        try:
            rows = [r for r in captures(domain) if len(r) == 4 and REPORT.search(urllib.parse.unquote(r[1]))]
        except Exception as e:  # one unreachable domain must not lose the others
            print(f"{domain}: FAILED {e}", file=sys.stderr)
            failed.append(domain)
            continue
        print(f"{domain}: {len(rows)} report-like captures", file=sys.stderr)
        out.writerows(rows)
        sys.stdout.flush()
        time.sleep(5)
    if failed:
        sys.exit(f"Failed domains: {' '.join(failed)}")


def sha1_base32(data):
    """The digest the Wayback Machine lists for a capture."""
    return base64.b32encode(hashlib.sha1(data).digest()).decode()


def cmd_fetch(listing, target):
    target = Path(target)
    target.mkdir(parents=True, exist_ok=True)
    with open(listing, newline="") as f:
        rows = list(csv.reader(f, delimiter="\t"))
    failed = []
    for timestamp, url, digest, _length in rows:
        dest = target / f"{digest}.pdf"
        if dest.exists():
            continue
        try:
            data = get(f"https://web.archive.org/web/{timestamp}id_/{url}")
            if not data.startswith(b"%PDF"):
                raise ValueError("not a PDF")
            if sha1_base32(data) != digest:
                raise ValueError("content does not match the listed digest")
            part = dest.with_suffix(".part")
            part.write_bytes(data)
            part.replace(dest)
            print(f"{digest}  {url}", file=sys.stderr)
        except Exception as e:  # one missing capture must not stop the run
            print(f"FAILED {digest}  {url}: {e}", file=sys.stderr)
            failed.append(digest)
        time.sleep(3)
    if failed:
        sys.exit(f"{len(failed)} of {len(rows)} captures not fetched")

if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "list":
        cmd_list(sys.argv[2:])
    elif len(sys.argv) == 4 and sys.argv[1] == "fetch":
        cmd_fetch(sys.argv[2], sys.argv[3])
    else:
        sys.exit(__doc__)
