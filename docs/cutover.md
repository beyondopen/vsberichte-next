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

1. **Admin account.** Confirm the existing account has admin access and
   first-user registration is closed.
2. **Legal review.** Confirm editorial responsibility under § 18 MStV
   with the operator, including the name and address if applicable.
   Review the legal basis for searchable personal data in historical
   documents, including Articles 9 and 10 GDPR. Confirm hosting, mail
   processing, backups and deletion periods with the operator. Review
   whether URL parameters can be omitted from both local and central logs
   before switching, as even autocomplete requests can contain names.
3. **Analytics.** Keep statistics off. Agree on retention and deletion of
   existing Matomo visits separately before offering opt-in statistics.

## Steps

### 1. Prepare and deploy the current code

Before deploying, compare and back up the CMS entries for `impressum` and
`datenschutz`. Resolve any intervening editorial changes. On a database copy
run the pending migrations and verify that `legal_pages` updates only these
two slugs from `content/pages/`. Its rollback keeps both texts. Restore
the saved entries separately if the wording needs reverting.

Check type checking, lint, Vitest and Playwright locally. After approval,
deploy the app. It runs pending migrations at startup. Check that
`/bund/2023` renders, `/api/bund/2023` reports German as its language,
and searching for a stem such as `antifa` finds compounds.

### 2. Reconcile the archive

On 27 December 2026 the preview held 662 German annual reports, 18 current
variants, 24 earlier states and no additional publications. Compare the
current inventory against the files on the volume before making changes.
Count each group separately. Compare the number of page rows for each
document with its declared page count. Investigate discrepancies before
running any import. Keep unapproved candidates outside the served volume.

Check that `/bund/2025/kurzfassung` and `/berlin/2008/en` render.
Verify the download archives and confirm that the analyses still use
only current German annual reports.

### 3. Yearly workflow in the new system

Filename ingestion, as described in the README under "Adding new reports".
Uploads through the Payload admin remain possible for single documents.

### 4. Content pages

Check the local pages through the footer and the newsletter form, also
without JavaScript. Review `/seite/faq`, the four quotes on
`/seite/ueber-uns` and legacy anchors such as `/#faq`.

### 5. Switch the domain

In the infrastructure repository's app definitions:

- move `verfassungsschutzberichte.de` and the `www.` redirect from `vsb` to
  `vsb-next`, keep the old app's internal hostname;
- leave `ANALYTICS_ENABLED` unset on `vsb-next` and verify that no request
  goes to Matomo with or without JavaScript;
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
