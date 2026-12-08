# Cutover: verfassungsschutzberichte.de to vsberichte-next

Moves the public domain from the Flask app `vsb` to the Next.js app
`vsb-next` on the same Dokku host. Each step names its check; production steps run one at
a time with a dry run first.

## Current state

| | Old (`vsb`) | New (`vsb-next` + `vsb-next-worker`) |
|---|---|---|
| Domains | `verfassungsschutzberichte.de`, `www.` (redirect), an internal app hostname, an onion service proxied to that hostname | an internal app hostname |
| Database | `vsb-db` | `vsb-next-db` (separate, own schema plus Payload tables) |
| Files | a shared data volume | the same volume, mounted at `/data` |
| New reports | `scripts/new_docs.sh` in the old repo, `update-docs` | not wired up |

Both apps read the same PDFs. Page images coexist on the volume (old: `.jpg`
and `.avif`, new: `.png`). `wordpos/` is shared by file name.

## Blockers

1. **Admin account.** Payload has no user, so `/admin/create-first-user` is
   open to anyone. Create the account before anything else.
2. **Analytics.** The Matomo snippet renders only if `ANALYTICS_ENABLED=true`
   is set in the app environment; `vsb-next` does not set it.

Both databases hold the same 662 main reports. The volume has 672 PDFs: the
other ten are variants the old site never ingested, seven federal short
versions (`vsbericht-<year>-kurzfassung.pdf`) and three English Berlin
reports (`vsbericht-be-<year>_en.pdf`).

## Steps

### 1. Deploy the current code

The deploy runs the migrations at start-up: prefix search, the language
column on `document`, and the language code in the Payload collection.

Check: `tsc`, `eslint`, `vitest` and Playwright green locally; after the
deploy, `/bund/2023` renders, `/api/bund/2023` reports `"language": "de"`,
and a search for a stem such as `antifa` finds compounds.

### 2. Ingest the variants

Dry run: list the PDFs on the volume without a row in `vsb-next-db`:

```sh
ls <data volume>/pdfs > on-disk.txt
# compare with: SELECT file_url FROM document
```

The list must contain exactly the ten variants above. Ingestion writes page
images and word positions under their own file names, so nothing of the
main reports is touched. Then, in `vsb-next-worker`:

```sh
python ingest.py 'vsbericht-*-kurzfassung'
python ingest.py 'vsbericht-*_en'
```

Legacy mode commits the `document` row before its pages. If a run fails
halfway, delete that row before retrying, or the retry fails on the
existing document.

Rebuild the text archive, which lists the documents of the database (the PDF
archive covers the volume and already holds the variants):

```sh
python create_zips.py
```

After the run, trigger `POST /api/revalidate` with the `x-revalidate-secret`
header. Check: 672 documents, ten of them variants with `num_pages` equal to
their page rows; `/bund/2025/kurzfassung` and `/berlin/2008/en` render; the
analysis numbers for a term match those before the run.

### 3. Yearly workflow in the new system

Filename ingestion, as described in the README under "Adding new reports".
Uploads through the Payload admin remain possible for single documents.

### 4. Content pages

`content/pages/` holds imprint, FAQ, about and contact with the old site's
texts; the migration `import_pages` upserts them by slug at start-up, as
`import_news` did for the four posts. Check: `/seite/faq`, `/seite/ueber-uns`
with its four quotes, and the former homepage anchors such as `/#faq`.

### 5. Switch the domain

In the infrastructure repository's app definitions:

- move `verfassungsschutzberichte.de` and the `www.` redirect from `vsb` to
  `vsb-next`, keep the old app's internal hostname;
- set `ANALYTICS_ENABLED=true` on `vsb-next` (the canonical base URL is
  already `https://verfassungsschutzberichte.de`);
- drop `add_header X-Robots-Tag "noindex, nofollow"` from the `vsb-next`
  nginx snippet, or search engines delist the site;
- point the onion service at the new app's hostname.

Dry run with `--check --diff`, then apply. Check: TLS certificate for both
names, `/`, `/bund/2025`, `/suche?q=…`, `/api`, `/sitemap.xml`, a page
image, a PDF, the ZIP downloads, the onion address.

### 6. Rollback

Move the domains back to `vsb` in the same file and apply. The old app keeps
running, unchanged, on its internal hostname until the new one has served the
domain for a full yearly update.

## After cutover

New reports go only into the new system. Retire `vsb` and `vsb-db` after the
next yearly update has gone through the new workflow.
