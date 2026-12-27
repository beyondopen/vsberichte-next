# vsberichte-next

Archive of the annual reports of the German domestic intelligence agencies
(Verfassungsschutzberichte) of the federation and the 16 states: full-text
search, a page viewer, term trends across years and states, and a JSON API.
It serves [verfassungsschutzberichte.de](https://verfassungsschutzberichte.de).

## Stack

| Part | What it does |
|---|---|
| Next.js (App Router) | public site, API routes under `/api` |
| Payload CMS | admin at `/admin`, REST under `/cms`; pages, news, media, users |
| PostgreSQL | Payload tables plus the search tables `document`, `document_page`, `token_count` |
| Python worker (`scripts/`) | FastAPI service and CLI: text extraction, page images, word positions, ZIP archives |

The site reads search data with plain SQL (`src/lib/queries`); Payload owns
only the CMS collections.

## Data directory

`DATA_DIR` (default `/data`) holds everything derived from the PDFs:

| Path | Content |
|---|---|
| `pdfs/` | the reports, named `vsbericht-<state>-<year>.pdf`, federal reports without a state code |
| `images/` | one PNG per page, `<pdf stem>_<page index>.png` |
| `wordpos/` | word positions per page for search highlighting, gzipped JSON |
| `comparisons/` | text comparison of each earlier state with its current document, JSON |
| `zips/` | archives of all PDFs and all texts for download |

`scripts/filenames.py` reads all metadata from the file name and refuses
names it does not understand:

```
vsbericht[-<state>]-<year>[-<type>[-<slug>]][--stand-<YYYY-MM-DD>][_<language>].pdf
```

| Example | Meaning |
|---|---|
| `vsbericht-bw-2025.pdf` | annual report |
| `vsbericht-2013-kurzfassung.pdf` | short version (also `parlamentarisch`) |
| `vsbericht-be-2008_en.pdf` | translation (ISO 639-1, German without suffix) |
| `vsbericht-2023-broschuere-reichsbuerger.pdf` | publication: `lagebild`, `broschuere`, `kompendium`, `flyer`, with a slug |
| `vsbericht-sn-2018--stand-2019-06-30.pdf` | earlier state of a report |

Publications and earlier states need a sidecar with the same name and
`.json` holding the publish decision. Everything in `pdfs/` is served and
archived, so a file goes there only once its sidecar says `"publish": true`;
the ingestion refuses a missing decision and `false`, and unpublished states
stay in a closed archive outside the data directory:

```json
{ "publish": true, "title": "…", "revision_note": "…", "source_url": "https://…",
  "sources": [{ "kind": "urteil", "title": "…", "date": "2013-06-26",
                "docket": "6 C 4.12", "url": "https://…" }] }
```

`title` is required for publications, `revision_note` for earlier states,
`source_url` and `sources` are optional. `sources` is the evidence for a
change: `kind` is one of `urteil`, `beschluss`, `pressemitteilung`, `presse`,
`drucksache`, `amtlich`; `title` and an https `url` are required, `date` and
`docket` optional. Earlier states and publications stay out of the
report lists, figures and analysis. Publications are listed on
`/publikationen` and live at `/<authority>/<year>/<type>/<slug>`; the search
includes them, and earlier states, only when the visitor ticks the box.
The slug `stand` is reserved for the earlier-state route.

The [publication source list](docs/publication-sources.md) records the first
review set, including joint editions and file quality issues.

Each state, year, type, language, slug and state date exists once; the
database rejects a second document for it, and an upload through the
Payload admin for an existing edition ends with an error naming the
document to remove first.

## Main reports and variants

Each state and year has one main report: the German Jahresbericht. Short
versions, parliamentary versions and translations are variants of it.

- The viewer shows the main report at `/<state>/<year>` and a variant at
  `/<state>/<year>/<variant>`, for example `/bund/2025/kurzfassung`,
  `/berlin/2008/en` or `/bund/2025/kurzfassung-en`. Text export and JSON
  API follow the same scheme; each viewer page links the other editions.
- Search covers all documents and marks variants.
- Analysis, trends, the map and the report grid count main reports only,
  so a translation or short version never counts a hit twice.
- The language filter on `/berichte` offers the languages present in the
  corpus. All pages are indexed with the German text-search configuration,
  so search in translations works on prefixes but without English stemming.

## Local development

Requires Node, Docker and `mise`.

```sh
cp .env.example .env
docker compose up -d db worker
npm install
npm run seed          # migrations, seed PDFs, ingestion, CMS pages, news
npm run dev
```

The seed creates seven small PDFs, among them a short version and an English
translation, so search, charts and variants have data. Create the
first admin user at `/admin` after seeding.

## Tests

```sh
npm run typecheck
npm run lint
npm test -- --coverage     # unit and integration, needs the db container
npm run test:e2e           # Playwright, starts the dev server on port 3333
```

The ingestion end-to-end test needs the worker container on port 8000.

## Adding new reports

Reports appear during the year after the one they cover. For each new PDF:

1. Run OCR and size reduction on the original (the old site's
   `scripts/new_docs.sh <dir> process`), then check text quality and page
   count against the original.
2. Copy the result to `pdfs/` under its canonical name.
3. Ingest it in the worker container:

   ```sh
   python ingest.py 'vsbericht-bw-2025'
   ```

   The argument is a glob without `.pdf`. Files that fail (existing
   document, unknown name, missing sidecar) are listed and the run exits
   non-zero. The `document` row is written before its pages; if
   a run fails halfway, delete that row before retrying.
4. Rebuild the download archives: `python create_zips.py`.
5. Expire the cached counts and charts:

   ```sh
   curl -X POST -H "x-revalidate-secret: $PAYLOAD_SECRET" https://<host>/api/revalidate
   ```

Uploading a PDF in the Payload admin (`Documents`) runs the same steps 3 and 5
through the worker, except for the ZIP archives.

## Earlier states

Authorities replace reports after publication: preliminary editions, press
editions, corrections, removals after court orders. The archive keeps such
earlier states next to the current one.

- The viewer of a report lists all states, marks the current one and links
  each earlier state at `/<state>/<year>[/<variant>]/stand/<YYYY-MM-DD>`.
  An earlier state opens with a notice that it is outdated, what differs and
  a link to the current state, followed by its sources. The JSON API of the current report lists the
  earlier states under `revisions`.
- `scripts/wayback.py list` lists the PDFs the Wayback Machine holds from the
  authorities' sites; `fetch` downloads them. Its digests match the SHA-1
  (base32) of a file, so files already in the archive drop out unread.
- `scripts/compare_states.py earlier.pdf later.pdf [--blocks]` diffs the text
  of two files. Removed or added passages of 12 words and more mark a real
  change; many small edits alone mostly mean a different text layer (OCR).
- The page of an earlier state lists these passages with their pages in both
  states. Ingestion writes the comparison to `comparisons/<stem>.json` for every
  earlier state the new document belongs to; `python compare_states.py --store
  --all` (or `--store <stem> …`) rebuilds them. A comparison names the ids of
  both documents, so one made against a replaced current document is not shown.
  A file whose pages are more than 15 % without text gets no comparison. Upload
  only files with a text layer (OCR, as for `pdfs/`): scanned pages without one
  in an otherwise readable file show up as changed passages.
- When the authority replaces a report with a newer file, the file in the
  archive becomes an earlier state: put its sidecar into `pdfs/`, run
  `python demote.py vsbericht-2024 2025-06-10` (dry run, then `--apply`),
  then ingest the newer file under the old name. Pages and text stay; PDF,
  images and word positions are copied to the state's name. The newer file
  gets page images named `<stem>.<id>_<n>`, so cached images of the earlier
  file never show for it. Run demotion, ingestion and `POST /api/revalidate`
  in one go: until the cache is cleared, rendered pages still show the
  earlier state as current.
- The state date is the day the file was published or, if unknown, its
  earliest capture. Name, sidecar and ingestion follow
  [Data directory](#data-directory).

## News and pages

News articles live as markdown in `content/news/`, images in
`content/news/images/`. Frontmatter: `title`, `date` and `slug` are required,
`tags` (`[a, b]`) and `coverImage` are optional.

```sh
npx tsx scripts/seed-content.ts
```

creates or updates each article and each page in `content/pages/` by slug.
It overwrites admin edits to matching slugs. Use this on the local seed
database only. The `legal_pages` migration updates just the imprint and
privacy notice on an existing installation.

## Deployment

The app and the worker are built from this repository (`Dockerfile`,
`scripts/Dockerfile`) and share the data directory. Required environment:

| Variable | App | Worker |
|---|---|---|
| `DATABASE_URL` | yes | yes |
| `PAYLOAD_SECRET` | yes, Payload refuses to start without it | – |
| `DATA_DIR` | yes | yes |
| `MEDIA_DIR` | uploads directory | – |
| `WORKER_URL` | yes | – |

Leave `ANALYTICS_ENABLED` unset by default. Setting it to `true` offers
opt-in statistics on the privacy page. Consent lasts until withdrawal or
reload. Only the six main section paths can be sent to Matomo.
Production runs pending migrations at server start (`prodMigrations`);
locally use `npm run migrate`.

The move from the previous Flask site is planned in
[docs/cutover.md](docs/cutover.md).
