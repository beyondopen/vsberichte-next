# Further publications and report revisions

**Status:** Agreed; step 2 implemented

**Goal:** Collect two kinds of documents the archive does not hold yet:

1. **Further publications** of the authorities: topic brochures, situation
   reports (Lagebilder), compendia, flyers.
2. **Revisions** of annual reports: earlier states of a report that was later
   changed, for example after a court order, a correction or a reissue.

Both touch the data model and the URLs, so this document settles the design
before any code changes.

## Current state

- A document is identified by jurisdiction, year, document type and language
  (unique index `document_edition_key`). Types with labels:
  `jahresbericht`, `kurzfassung`, `lagebild`, `broschuere`, `kompendium`,
  `flyer`, `parlamentarisch`. Before step 3, only `kurzfassung` and `_parl`
  were recognised from file names.
- Variants (short versions, translations) have their own URL,
  `/<jurisdiction>/<year>/<variant>`, and are left out of the analysis and the
  homepage figures.
- A new file for an existing report replaces the old one. The old file is moved
  to an archive of replaced files and disappears from the site.
- Known changes are noted as text only: `changes` and `comments` in
  `src/lib/report-info.ts` (Bayern 2019 after a court ruling, Sachsen-Anhalt 2012
  anonymised).

### Inventory of the replaced files

| File | Finding | Use |
|---|---|---|
| Bremen, Hamburg, Schleswig-Holstein 2023 | byte-identical to the current files; renamed only | none |
| a file filed as `rl-2023` | not a report of a German authority | none |
| Sachsen 2017 | same 365 pages, differs in OCR only | none |
| Sachsen 2018 | 303 pages; the current file has 281. Missing in the current file: chapter 3.8 "Linksextremistische Musikszene" (8 pages), one page on Reichsbürger groups, most of the index | **revision**: the archive currently holds the shorter state |
| Sachsen-Anhalt 2012 | original before the anonymisation of a wrongly named person | **must not be published** (see below) |

Sachsen 2018 needs checking first: which state did the authority publish
first, which later, and why. Both carry "Vorabfassung" on the title page.

## Data model

One table stays the source for search, viewer and analysis. Two columns are
added to `document`:

| Column | Type | Meaning |
|---|---|---|
| `slug` | `varchar NOT NULL DEFAULT ''` | short name of a publication within its type and year, e.g. `reichsbuerger`; empty for annual reports and their variants |
| `revision_date` | `date NULL` | date of the state this file shows; `NULL` for the current state |

Further columns for revisions: `revision_note` (why it changed: court order,
correction, reissue) and `source_url` (where the file was found, e.g. a
Wayback Machine capture).

The unique index becomes (jurisdiction, year, document_type, language, slug,
revision_date) with `NULLS NOT DISTINCT`, so there is exactly one current state
per document.

`CURRENT_REPORT_SQL` (`slug = '' AND revision_date IS NULL`) selects annual
reports and their variants in their current state; `MAIN_REPORT_SQL` builds on
it. Every count, chart, list and the default search keep using these only.

## URLs

| What | URL |
|---|---|
| Annual report, current state | `/bund/2023` (unchanged) |
| Earlier state | `/bund/2023/stand/2023-06-18` |
| Publication | `/bund/2023/broschuere/reichsbuerger` |
| All publications | `/publikationen`, filterable by authority, type, year |

The report page lists earlier states with date and note under the current one.
A later step adds a page comparison: the pages removed or changed between two
states, matched by text like the inventory above.

## Search and analysis

- **Analysis and homepage:** current annual reports only, as now.
- **Search:** by default annual reports and their variants (current state).
  A filter "Publikationen einbeziehen" adds the publications, a filter
  "frühere Stände" adds earlier states. Hits from an earlier state are marked
  as such.
- Publications keep their own year (publication year, not reporting year).

## File names and ingestion

| Kind | File name |
|---|---|
| Publication | `vsbericht-2023-broschuere-reichsbuerger.pdf` (federal: no state code) |
| Earlier state | `vsbericht-sn-2018--stand-2019-06-30.pdf` |

The ingestion reads type, slug and revision date from the name. Unknown parts
make it fail with a message instead of guessing. Title, note and source come
from a sidecar `.json` next to the PDF, so they are versioned with the file.

## What is not published

Some states were changed for good reason. A state that was withdrawn because
it named a private person wrongly (Sachsen-Anhalt 2012) stays in the dark
archive. For states withdrawn after a court order against the authority
(Bayern 2019), publishing the earlier state as documentation of the change is
a legal question to settle before upload. Each revision gets this decision
in its sidecar (`"publish": true|false`); without it the ingestion refuses
the file.

## Sources

- **Wayback Machine:** the CDX API lists every captured PDF under an
  authority's domain with its capture dates. Different checksums for the same
  URL are candidate revisions; new URLs are candidate publications. A small
  CLI lists candidates; downloads and uploads stay manual.
- **Deutsche Nationalbibliothek:** legal deposit holds printed and electronic
  editions, also of publications.
- **Freedom-of-information requests** for withdrawn states and missing years.
- **Press reports** on withdrawn passages point to cases worth looking for.

## Steps

1. Clarify Sachsen 2018 (which state is the earlier one) and settle the legal
   question for Bayern 2019.
2. Schema migration (`slug`, `revision_date`, `revision_note`, `source_url`)
   and the new unique index; `CURRENT_REPORT_SQL` keeps every existing query on
   current annual reports and their variants. Existing data needs no change.
   The publish decision lives in the sidecar only: unpublished files are never
   ingested.
3. Ingestion: file-name parsing, sidecar, refusal without a decision.
4. Viewer: earlier states under the current one; the `stand` route.
5. Publications: route, `/publikationen` as their own section, search filters.
6. Wayback CLI for candidates, then the first collection round per authority.
7. Page comparison between states.

## Decisions

- **Scope:** every publication of the authorities, flyers and campaign material
  included.
- **Presentation:** publications get their own section; the homepage figures
  and the analysis stay with annual reports.
- **Withdrawn states:** the maintainer settles the legal question per case and
  records it in the sidecar.
