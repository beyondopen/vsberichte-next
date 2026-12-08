#!/usr/bin/env python3
"""Compare two states of a report by their text.

  python compare_states.py earlier.pdf later.pdf [--blocks]

Prints one JSON line: page counts; the share of 8-word sequences found in only
one of the files, which ignores layout and line breaks; words removed and added
in blocks of at least 12 consecutive words (passages, chapters); and the number
of smaller edits, mostly OCR noise but also corrections such as a replaced name.
With --blocks it lists every edit with its pages and words.
"""
import difflib
import json
import re
import sys

import pdftotext

PASSAGE = 12
SHINGLE = 8
WORD = re.compile(r"[a-zäöüß0-9]+")
JOIN_HYPHEN = re.compile(r"(?<=[a-zäöüß])-\s*\n\s*(?=[a-zäöüß])")


def lines_with_pages(path):
    """Non-empty lines as word tuples, each with its 1-based page number."""
    with open(path, "rb") as f:
        pages = list(pdftotext.PDF(f))
    lines = []
    for number, text in enumerate(pages, 1):
        for line in JOIN_HYPHEN.sub("", text.lower()).splitlines():
            words = tuple(WORD.findall(line))
            if words:
                lines.append((words, number))
    return len(pages), lines


def shingles(lines):
    words, _ = flatten(lines)
    return {" ".join(words[i:i + SHINGLE]) for i in range(len(words) - SHINGLE + 1)}


def only_share(mine, other):
    return round(len(mine - other) / len(mine), 4) if mine else None


def flatten(lines):
    words, page_of = [], []
    for line_words, page in lines:
        words += line_words
        page_of += [page] * len(line_words)
    return words, page_of


def page_range(page_of, start, end):
    if not page_of:
        return None
    if start == end:
        return page_of[min(start, len(page_of) - 1)]
    first, last = page_of[start], page_of[end - 1]
    return first if first == last else f"{first}-{last}"


def compare(a_path, b_path, with_blocks=False):
    # Align lines first; only the changed regions are diffed word by word, which
    # keeps full reports fast where one word-level diff over everything is not.
    pages_a, lines_a = lines_with_pages(a_path)
    pages_b, lines_b = lines_with_pages(b_path)
    removed = added = small = 0
    blocks = []
    keys_a, keys_b = [w for w, _ in lines_a], [w for w, _ in lines_b]
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, keys_a, keys_b, autojunk=False).get_opcodes():
        if tag == "equal":
            continue
        a, page_a = flatten(lines_a[i1:i2])
        b, page_b = flatten(lines_b[j1:j2])
        for wtag, k1, k2, l1, l2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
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
                    "first_pages": page_range(page_a, k1, k2), "second_pages": page_range(page_b, l1, l2),
                    "removed": " ".join(a[k1:k2][:40]), "added": " ".join(b[l1:l2][:40]),
                })
    shingles_a, shingles_b = shingles(lines_a), shingles(lines_b)
    words_a = sum(len(w) for w, _ in lines_a)
    words_b = sum(len(w) for w, _ in lines_b)
    result = {
        "pages": [pages_a, pages_b], "words": [words_a, words_b],
        "only_in_first": only_share(shingles_a, shingles_b), "only_in_second": only_share(shingles_b, shingles_a),
        "passage_words_removed": removed, "passage_words_added": added, "small_edits": small,
    }
    if with_blocks:
        result["blocks"] = blocks
    return result


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if a != "--blocks"]
    if len(args) != 2:
        sys.exit(__doc__)
    print(json.dumps(compare(args[0], args[1], "--blocks" in sys.argv), ensure_ascii=False))
