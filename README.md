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
{ "publish": true, "title": "…", "revision_note": "…", "source_url": "https://…" }
```

`title` is required for publications, `revision_note` for earlier states,
`source_url` is optional. Earlier states and publications stay out of the
lists, figures, analysis and default search.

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

## News and pages

News articles live as markdown in `content/news/`, images in
`content/news/images/`. Frontmatter: `title`, `date` and `slug` are required,
`tags` (`[a, b]`) and `coverImage` are optional.

```sh
npx tsx scripts/seed-news.ts
```

creates or updates each article by slug and uploads its images once. Editing
an article in the admin and running the script again overwrites the edit. The
migration `import_news` ran the same import once in production; articles
written in the admin afterwards need no file here.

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

`ANALYTICS_ENABLED=true` in the app environment adds the Matomo snippet.
Production runs pending migrations at server start (`prodMigrations`);
locally use `npm run migrate`.

The move from the previous Flask site is planned in
[docs/cutover.md](docs/cutover.md).
