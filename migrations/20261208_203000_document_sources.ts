import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Evidence for why an earlier state was replaced: court decisions, press, official notices. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE document ADD COLUMN IF NOT EXISTS sources jsonb NOT NULL DEFAULT '[]'::jsonb;`)
}

/** Refuses while sources are recorded, so a rollback never drops them. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  const { rows } = await db.execute(sql`SELECT COUNT(*)::int AS n FROM document WHERE sources <> '[]'::jsonb`)
  const n = Number((rows[0] as { n: number }).n)
  if (n > 0) {
    throw new Error(`${n} documents have sources; remove them before rolling back`)
  }
  await db.execute(sql`ALTER TABLE document DROP COLUMN IF EXISTS sources;`)
}
