import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * ISO 639-1 language per report; tables created before the initial migration lack it.
 * Earlier filename ingestion stored translations as document_type 'english'.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE document ADD COLUMN IF NOT EXISTS language varchar NOT NULL DEFAULT 'de';
    UPDATE document SET document_type = 'jahresbericht', language = 'en' WHERE document_type = 'english';`)
}

/** Keeps the column: the initial migration's table definition already includes it. */
export async function down(): Promise<void> {}
