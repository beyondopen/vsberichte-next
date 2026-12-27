import type { MigrateUpArgs } from '@payloadcms/db-postgres'
import { importPages } from '../src/lib/content-import'

export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await importPages({ payload, req, only: ['impressum', 'datenschutz'] })
}

export async function down(): Promise<void> {
  // Keep the current notices and any subsequent editorial corrections on rollback.
}
