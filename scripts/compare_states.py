#!/usr/bin/env python3
"""Compare two states of a report by their text.

  python compare_states.py earlier.pdf later.pdf [--blocks]
  python compare_states.py --store (--all | <earlier file stem> ...)

The first form prints one JSON line: page counts; the share of 8-word sequences
found in only one of the files, which ignores layout and line breaks; words
removed and added in blocks of at least 12 consecutive words (passages,
chapters); and the number of smaller edits, mostly OCR noise but also
corrections such as a replaced name. With --blocks it lists every edit.

--store compares earlier states in the database with their current document and
writes DATA_DIR/comparisons/<earlier file stem>.json for the viewer.
"""
import difflib
import json
import os
import re
import sys
from pathlib import Path

import pdftotext

PASSAGE = 12
SHINGLE = 8
SHOWN_WORDS = 150
# Healthy reports leave at most about 6 % of pages nearly empty (covers, dividers,
# full-page pictures); far more means the text layer is missing
NEAR_EMPTY_WORDS = 5
MAX_NEAR_EMPTY_SHARE = 0.15
WORD = re.compile(r"[a-zäöüß0-9]+")
JOIN_HYPHEN = re.compile(r"(?<=[a-zäöüßA-ZÄÖÜ])-\s*\n\s*(?=[a-zäöüß])")
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://postgres:password@localhost:5433/postgres")
DATA_DIR = Path(os.environ.get("DATA_DIR", "/data"))


def lines_with_pages(path):
    """Non-empty lines as (keys, words, page): normalised keys to compare, original words to show."""
    with open(path, "rb") as f:
        pages = list(pdftotext.PDF(f))
    lines = []
    for number, text in enumerate(pages, 1):
        for line in JOIN_HYPHEN.sub("", text).splitlines():
            keys, words = [], []
            for word in line.split():
                key = "".join(WORD.findall(word.lower()))
                if key:
                    keys.append(key)
                    words.append(word)
            if keys:
                lines.append((tuple(keys), words, number))
    return len(pages), lines


def flatten(lines):
    keys, words, page_of = [], [], []
    for line_keys, line_words, page in lines:
        keys += line_keys
        words += line_words
        page_of += [page] * len(line_keys)
    return keys, words, page_of


def shingles(lines):
    keys, _, _ = flatten(lines)
    return {" ".join(keys[i:i + SHINGLE]) for i in range(len(keys) - SHINGLE + 1)}


def only_share(mine, other):
    return round(len(mine - other) / len(mine), 4) if mine else None


def pages_of(page_of, start, end, around):
    """First and last page of a word range; for an empty range the page where it sits."""
    if not page_of:
        return [around, around]
    if start == end:
        page = page_of[min(start, len(page_of) - 1)]
        return [page, page]
    return [page_of[start], page_of[end - 1]]


def near_empty_share(lines, pages):
    """Share of pages with almost no extracted words."""
    per_page = [0] * pages
    for keys, _, page in lines:
        per_page[page - 1] += len(keys)
    return round(sum(1 for n in per_page if n < NEAR_EMPTY_WORDS) / pages, 3) if pages else 1.0


def page_at(lines, index, last_page):
    """Page of the line at index, or the last page past the end."""
    return lines[index][2] if index < len(lines) else last_page


def shown(words, start, end):
    return {"words": end - start, "text": " ".join(words[start:min(end, start + SHOWN_WORDS)])}


def compare(a_path, b_path, with_blocks=False):
    # Align lines first; only the changed regions are diffed word by word, which
    # keeps full reports fast where one word-level diff over everything is not.
    pages_a, lines_a = lines_with_pages(a_path)
    pages_b, lines_b = lines_with_pages(b_path)
    removed = added = small = 0
    blocks = []
    line_keys_a, line_keys_b = [k for k, _, _ in lines_a], [k for k, _, _ in lines_b]
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, line_keys_a, line_keys_b, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        keys_a, words_a, page_a = flatten(lines_a[i1:i2])
        keys_b, words_b, page_b = flatten(lines_b[j1:j2])
        around_a, around_b = page_at(lines_a, i1, pages_a), page_at(lines_b, j1, pages_b)
        for wtag, k1, k2, l1, l2 in difflib.SequenceMatcher(None, keys_a, keys_b, autojunk=False).get_opcodes():
            if wtag == "equal":
                continue
            passage = max(k2 - k1, l2 - l1) >= PASSAGE
            if passage:
                removed += k2 - k1
                added += l2 - l1
            else:
                small += 1
            if with_blocks:
                blocks.append({
                    "passage": passage,
                    "first_pages": pages_of(page_a, k1, k2, around_a), "second_pages": pages_of(page_b, l1, l2, around_b),
                    "removed": shown(words_a, k1, k2), "added": shown(words_b, l1, l2),
                })
    shingles_a, shingles_b = shingles(lines_a), shingles(lines_b)
    result = {
        "near_empty_pages": [near_empty_share(lines_a, pages_a), near_empty_share(lines_b, pages_b)],
        "pages": [pages_a, pages_b],
        "words": [sum(len(k) for k, _, _ in lines_a), sum(len(k) for k, _, _ in lines_b)],
        "only_in_first": only_share(shingles_a, shingles_b), "only_in_second": only_share(shingles_b, shingles_a),
        "passage_words_removed": removed, "passage_words_added": added, "small_edits": small,
    }
    if with_blocks:
        result["blocks"] = blocks
    return result


EARLIER_WITH_CURRENT = """
    SELECT e.id, e.file_url, c.id, c.file_url
    FROM document e
    JOIN document c ON c.jurisdiction = e.jurisdiction AND c.year = e.year AND c.document_type = e.document_type
                   AND c.language = e.language AND c.slug = e.slug AND c.revision_date IS NULL
    WHERE e.revision_date IS NOT NULL
"""


class IncompleteComparison(Exception):
    """Some earlier states were not compared because a text layer is missing."""

    def __init__(self, skipped, written):
        super().__init__(f"no usable text layer: {' '.join(skipped)}")
        self.skipped, self.written = skipped, written


def store(conn, data_dir, stems=None):
    """Write the comparison of each earlier state (all, or those named by file stem) with its current document.

    Returns the stems written; an earlier state without a current document gets no file.
    Raises IncompleteComparison after the others are written when a text layer is missing.
    """
    cur = conn.cursor()
    cur.execute(EARLIER_WITH_CURRENT + " ORDER BY e.file_url")
    rows = cur.fetchall()
    if stems is not None:
        rows = [r for r in rows if Path(r[1]).stem in stems]
    out_dir = data_dir / "comparisons"
    out_dir.mkdir(exist_ok=True)
    # Old results may describe replaced files: all go first, so a failure leaves none
    for _, earlier_url, _, _ in rows:
        (out_dir / f"{Path(earlier_url).stem}.json").unlink(missing_ok=True)
    written, skipped = [], []
    for earlier_id, earlier_url, current_id, current_url in rows:
        stem = Path(earlier_url).stem
        result = compare(data_dir / earlier_url.lstrip("/"), data_dir / current_url.lstrip("/"), with_blocks=True)
        if any(share > MAX_NEAR_EMPTY_SHARE for share in result["near_empty_pages"]):
            print(f"  {stem}: text layer missing on many pages ({result['near_empty_pages']}), not compared",
                  file=sys.stderr)
            skipped.append(stem)
            continue
        result["blocks"] = [b for b in result["blocks"] if b["passage"]]
        result.update(earlier_id=earlier_id, current_id=current_id)
        tmp = out_dir / f"{stem}.json.tmp"
        tmp.write_text(json.dumps(result, ensure_ascii=False))
        tmp.replace(out_dir / f"{stem}.json")
        print(f"  compared {stem}: {len(result['blocks'])} passages, {result['small_edits']} small edits")
        written.append(stem)
    if skipped:
        raise IncompleteComparison(skipped, written)
    return written


def store_for_document(conn, data_dir, doc_id):
    """After ingesting a document: refresh the comparisons it takes part in."""
    cur = conn.cursor()
    cur.execute(EARLIER_WITH_CURRENT + " AND (e.id = %s OR c.id = %s)", (doc_id, doc_id))
    stems = {Path(r[1]).stem for r in cur.fetchall()}
    return store(conn, data_dir, stems) if stems else []


def main():
    args = sys.argv[1:]
    if args[:1] == ["--store"]:
        import psycopg2

        targets = args[1:]
        if not targets:
            sys.exit("--store needs --all or file stems of earlier states")
        wanted = None if targets == ["--all"] else set(targets)
        problems = []
        try:
            written, skipped = store(psycopg2.connect(DATABASE_URL), DATA_DIR, wanted), []
        except IncompleteComparison as e:
            written, skipped = e.written, e.skipped
            problems.append(str(e))
        missing = sorted(wanted - set(written) - set(skipped)) if wanted else []
        if missing:
            problems.append(f"no earlier state with a current document: {', '.join(missing)}")
        if problems:
            sys.exit("\n".join(problems))
        return
    paths = [a for a in args if a != "--blocks"]
    if len(paths) != 2:
        sys.exit(__doc__)
    print(json.dumps(compare(paths[0], paths[1], "--blocks" in args), ensure_ascii=False))


if __name__ == "__main__":
    main()
