"""Turn the current edition of a report into an earlier state.

    python demote.py vsbericht-2024 2025-06-10 [--apply]

The document keeps its pages, text and counts and moves to
vsbericht-2024--stand-2025-06-10. That name needs its sidecar in pdfs/
first. PDF, page images and word positions are copied, not moved, so the
old names keep working until the new current edition replaces them.
Without --apply it only reports what it would do.
"""
import argparse
import filecmp
import json
import os
import shutil
import sys
from datetime import date
from pathlib import Path

import psycopg2

from filenames import parse_filename, read_sidecar

DATA_DIR = Path(os.environ.get("DATA_DIR", "/data"))
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://postgres:password@localhost:5433/postgres")


def state_stem(stem, state_date):
    base, sep, language = stem.partition("_")
    return f"{base}--stand-{state_date.isoformat()}{sep}{language}"


def plan(conn, stem, state_date):
    meta = parse_filename(stem + ".pdf")
    if meta["revision_date"] or meta["slug"]:
        raise ValueError(f"{stem} is not a current report or variant")
    new_stem = state_stem(stem, state_date)
    new_pdf = DATA_DIR / "pdfs" / f"{new_stem}.pdf"
    sidecar = read_sidecar(new_pdf, parse_filename(new_pdf.name))
    if sidecar is None:
        raise ValueError(f"{new_stem}.json says publish: false; such a state stays out of pdfs/")

    cur = conn.cursor()
    cur.execute(
        "SELECT id FROM document WHERE file_url = %s AND slug = '' AND revision_date IS NULL",
        (f"/pdfs/{stem}.pdf",),
    )
    row = cur.fetchone()
    if not row:
        raise ValueError(f"no current document with /pdfs/{stem}.pdf")
    doc_id = row[0]
    cur.execute("SELECT page_number, file_url FROM document_page WHERE document_id = %s ORDER BY page_number", (doc_id,))
    pages = cur.fetchall()

    copies = [(DATA_DIR / "pdfs" / f"{stem}.pdf", new_pdf)]
    for _, url in pages:
        # images are <stem>_<n>, or <stem>.<document id>_<n> for a replaced edition
        image = Path(url)
        prefix, _, index = image.stem.rpartition("_")
        if prefix not in (stem, f"{stem}.{doc_id}") or not index.isdigit():
            raise ValueError(f"page image {url} does not belong to {stem}")
        copies.append((DATA_DIR / url.lstrip("/"), DATA_DIR / "images" / f"{new_stem}_{index}{image.suffix}"))
        wordpos = DATA_DIR / "wordpos" / f"{prefix}_{index}.json.gz"
        if wordpos.exists():
            copies.append((wordpos, wordpos.with_name(f"{new_stem}_{index}.json.gz")))
    missing = [str(src) for src, _ in copies if not src.exists()]
    if missing:
        raise ValueError(f"{len(missing)} files missing, first: {missing[0]}")
    # identical copies left by an interrupted run are fine
    taken = [str(dst) for src, dst in copies if dst.exists() and not filecmp.cmp(src, dst, shallow=False)]
    if taken:
        raise ValueError(f"{len(taken)} other files exist under the new names, first: {taken[0]}")
    return doc_id, new_stem, sidecar, copies, len(pages)


def apply(conn, stem, state_date, doc_id, new_stem, sidecar, copies):
    for src, dst in copies:
        shutil.copy2(src, dst)
    cur = conn.cursor()
    cur.execute(
        """UPDATE document SET file_url = %s, revision_date = %s, revision_note = %s, source_url = %s, sources = %s
           WHERE id = %s""",
        (f"/pdfs/{new_stem}.pdf", state_date, sidecar["revision_note"], sidecar.get("source_url"),
         json.dumps(sidecar.get("sources", [])), doc_id),
    )
    cur.executemany(
        "UPDATE document_page SET file_url = %s WHERE document_id = %s AND file_url = %s",
        [("/" + str(dst.relative_to(DATA_DIR)), doc_id, "/" + str(src.relative_to(DATA_DIR)))
         for src, dst in copies if src.parent.name == "images"],
    )
    conn.commit()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("stem", help="current file name without .pdf, e.g. vsbericht-2024")
    parser.add_argument("state_date", type=date.fromisoformat, help="state date of that file, YYYY-MM-DD")
    parser.add_argument("--apply", action="store_true", help="copy the files and update the database")
    args = parser.parse_args()

    conn = psycopg2.connect(DATABASE_URL)
    try:
        doc_id, new_stem, sidecar, copies, pages = plan(conn, args.stem, args.state_date)
    except ValueError as e:
        sys.exit(str(e))
    print(f"{args.stem} -> {new_stem}: document {doc_id}, {pages} pages, {len(copies)} files to copy")
    if args.apply:
        apply(conn, args.stem, args.state_date, doc_id, new_stem, sidecar, copies)
        print("done; ingest the new current edition under the old name next")
    else:
        print("dry run; add --apply")


if __name__ == "__main__":
    main()
