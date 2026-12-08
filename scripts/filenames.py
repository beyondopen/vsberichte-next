"""Metadata of a PDF from its file name and its sidecar JSON.

vsbericht[-<authority>]-<year>[-<type>[-<slug>]][--stand-<YYYY-MM-DD>][_<language>].pdf

No authority means the federal office. Report variants (kurzfassung,
parlamentarisch) carry no slug; publications need one. Earlier states and
publications need a sidecar (same name, .json) with the publish decision.
"""
import json
import re
from datetime import date
from pathlib import Path

from report_info import report_info

VARIANT_TYPES = {"kurzfassung", "parlamentarisch"}
PUBLICATION_TYPES = {"lagebild", "broschuere", "kompendium", "flyer"}

NAME = re.compile(
    r"^vsbericht(?:-(?P<authority>[a-z]{2}))?-(?P<year>\d{4})"
    r"(?:-(?P<type>[a-z]+)(?:-(?P<slug>[a-z0-9]+(?:-[a-z0-9]+)*))?)?"
    r"(?:--stand-(?P<revision>\d{4}-\d{2}-\d{2}))?"
    r"(?:_(?P<language>[a-z]{2}))?$"
)
AUTHORITIES = {code.lower(): name for code, name in report_info["abr"]}


def parse_filename(filename):
    """Jurisdiction, year, type, slug, revision date and language; ValueError on anything unknown."""
    stem = Path(filename).stem
    m = NAME.match(stem)
    if not m:
        raise ValueError(f"{filename}: name does not follow vsbericht[-xx]-YYYY[-type[-slug]][--stand-YYYY-MM-DD][_xx].pdf")
    authority, document_type, slug = m["authority"], m["type"] or "jahresbericht", m["slug"] or ""
    if authority and authority not in AUTHORITIES:
        raise ValueError(f"{filename}: unknown authority '{authority}'")
    if document_type != "jahresbericht" and document_type not in VARIANT_TYPES | PUBLICATION_TYPES:
        raise ValueError(f"{filename}: unknown document type '{document_type}'")
    if document_type in PUBLICATION_TYPES and not slug:
        raise ValueError(f"{filename}: a {document_type} needs a slug, e.g. -{document_type}-reichsbuerger")
    if slug == "stand":
        raise ValueError(f"{filename}: the slug 'stand' is reserved for earlier states")
    if document_type not in PUBLICATION_TYPES and slug:
        raise ValueError(f"{filename}: only publications carry a slug, '{document_type}' does not")
    revision = date.fromisoformat(m["revision"]) if m["revision"] else None
    return {
        "jurisdiction": AUTHORITIES[authority] if authority else "Bund",
        "year": int(m["year"]),
        "document_type": document_type,
        "slug": slug,
        "revision_date": revision,
        "language": m["language"] or "de",
    }


def read_sidecar(pdf_path, meta):
    """Sidecar fields for publications and earlier states; None if the file stays unpublished."""
    needs_sidecar = meta["slug"] or meta["revision_date"]
    sidecar = Path(pdf_path).with_suffix(".json")
    if not sidecar.exists():
        if needs_sidecar:
            raise ValueError(f"{sidecar.name} is missing: decide on publishing before the file goes into pdfs/")
        return {}
    data = json.loads(sidecar.read_text(encoding="utf-8"))
    if not isinstance(data.get("publish"), bool):
        raise ValueError(f"{sidecar.name}: 'publish' must be true or false")
    if not data["publish"]:
        return None
    missing = [f for f, needed in (("title", meta["slug"]), ("revision_note", meta["revision_date"])) if needed and not data.get(f)]
    if missing:
        raise ValueError(f"{sidecar.name}: missing {', '.join(missing)}")
    fields = {k: data.get(k) for k in ("title", "revision_note", "source_url")}
    fields["sources"] = check_sources(sidecar.name, data.get("sources", []))
    return fields


SOURCE_KINDS = {"urteil", "beschluss", "pressemitteilung", "presse", "drucksache", "amtlich"}


def check_sources(name, sources):
    """Evidence entries: kind, title and url required; date (YYYY-MM-DD) and docket optional."""
    if not isinstance(sources, list):
        raise ValueError(f"{name}: 'sources' must be a list")
    for i, s in enumerate(sources):
        where = f"{name}: sources[{i}]"
        if not isinstance(s, dict) or set(s) - {"kind", "title", "date", "docket", "url"}:
            raise ValueError(f"{where} allows only kind, title, date, docket, url")
        if s.get("kind") not in SOURCE_KINDS:
            raise ValueError(f"{where}: kind must be one of {', '.join(sorted(SOURCE_KINDS))}")
        if not s.get("title") or not str(s.get("url", "")).startswith("https://"):
            raise ValueError(f"{where} needs a title and an https url")
        if "date" in s and not (re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(s["date"])) and date.fromisoformat(s["date"])):
            raise ValueError(f"{where}: date must be YYYY-MM-DD")
    return sources
