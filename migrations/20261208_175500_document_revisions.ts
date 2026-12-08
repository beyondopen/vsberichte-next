import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Publications (slug) and earlier states of a document (revision_date) next to the
 * current one. NULL revision_date is the current state; NULLS NOT DISTINCT keeps it unique.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE document
      ADD COLUMN IF NOT EXISTS slug varchar NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS revision_date date,
      ADD COLUMN IF NOT EXISTS revision_note varchar,
      ADD COLUMN IF NOT EXISTS source_url varchar;
    DROP INDEX IF EXISTS document_edition_key;
    CREATE UNIQUE INDEX document_edition_key
      ON document (jurisdiction, year, document_type, language, slug, revision_date) NULLS NOT DISTINCT;`)
}

/** Refuses while publications or earlier states exist: the old key cannot hold them. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  const { rows } = await db.execute(
    sql`SELECT COUNT(*)::int AS n FROM document WHERE slug <> '' OR revision_date IS NOT NULL`,
  )
  const n = Number((rows[0] as { n: number }).n)
  if (n > 0) {
    throw new Error(`${n} publications or earlier states exist; remove them before rolling back`)
  }
  await db.execute(sql`
    DROP INDEX IF EXISTS document_edition_key;
    CREATE UNIQUE INDEX document_edition_key ON document (jurisdiction, year, document_type, language);
    ALTER TABLE document
      DROP COLUMN IF EXISTS source_url,
      DROP COLUMN IF EXISTS revision_note,
      DROP COLUMN IF EXISTS revision_date,
      DROP COLUMN IF EXISTS slug;`)
}
