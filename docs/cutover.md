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
2. **Missing documents.** `vsb-next-db` lacks every report added after its
   import: Bund, HB, MV, NI, RP, SN, BW, HE, SL and TH 2025.
3. **Stray row.** `document` id 10, `/pdfs/vsbericht-rl-2023.pdf`, filed as
   Bund 2023, with no file on disk. It is a second document for Bund 2023.
4. **News content.** `scripts/seed-news.ts` holds short summaries, not the
   four original posts (old repo `src/blog/posts/*.md`, about 1,900 words, with
   the images `vsberichte.jpg` and `regional.png`).
5. **Analytics.** The Matomo snippet renders only if `ANALYTICS_ENABLED=true`
   is passed as a build argument (`Dockerfile`), because pages are prerendered
   at build time. `vsb-next` has no build options set.

## Steps

### 1. Deploy the current code

Fixes awaiting deploy: annual report preferred when a year has several
documents, `/api` and the sitemap listing each year once, immediate cache
expiry after ingestion, redirects for `/impressum` and `/blog/*`, the report
year logic, umlauts in UI strings, `sharp` in the Payload config.

Check: `tsc`, `eslint`, `vitest` and Playwright green locally; after the
deploy, `/api` lists Bund years without duplicates and `/blog/36c3` answers
with 308.

### 2. Sync documents

Dry run: list the PDFs on the volume without a row in `vsb-next-db`:

```sh
ls <data volume>/pdfs > on-disk.txt
# compare with: SELECT file_url FROM document
```

Before the run, back up `wordpos/` for the affected files, because legacy
ingestion rewrites them. Then, per file, in `vsb-next-worker`:

```sh
python scripts/ingest.py 'vsbericht-bw-2025'
```

Legacy mode commits the `document` row before its pages. If a run fails
halfway, delete that row before retrying, or the retry stops at
"already added?".

After the run, trigger `POST /api/revalidate` with the `x-revalidate-secret`
header. Check: document count equals the PDF count, every new document has
`num_pages` equal to its page rows, and a search hit from each new report.

Decide row 10 against the old database: if `vsb-db` has no such document,
delete it with its pages and token counts.

### 3. Yearly workflow in the new system

Pick one path and document it in the README:

- **Filename ingestion:** keep `new_docs.sh process` for OCR and size
  reduction, copy into `pdfs/`, run `ingest.py '<stem>'`, then revalidate.
  No Payload involvement.
- **Payload upload:** upload the processed PDF in the admin, the job hands
  it to the worker, the worker writes the rows. This needs the admin account
  and makes the `documents` collection the record of truth from then on.

The ZIP downloads (`create_zips.py`) need a step in both paths.

### 4. Migrate news

Convert the four markdown posts to Lexical with their images uploaded to
`media`, replacing the seeded summaries. Slugs stay as in the redirects in
`next.config.ts`.

### 5. Switch the domain

In the infrastructure repository's app definitions:

- move `verfassungsschutzberichte.de` and the `www.` redirect from `vsb` to
  `vsb-next`, keep the old app's internal hostname;
- add the build argument `ANALYTICS_ENABLED=true` to `vsb-next` and rebuild
  (the canonical base URL is already `https://verfassungsschutzberichte.de`);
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
