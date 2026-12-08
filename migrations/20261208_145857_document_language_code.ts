import { type MigrateUpArgs, type MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "documents" ALTER COLUMN "language" SET DATA TYPE varchar;
  ALTER TABLE "documents" ALTER COLUMN "language" SET DEFAULT 'de';
  DROP TYPE "public"."enum_documents_language";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_documents_language" AS ENUM('de', 'en');
  ALTER TABLE "documents" ALTER COLUMN "language" SET DEFAULT 'de'::"public"."enum_documents_language";
  ALTER TABLE "documents" ALTER COLUMN "language" SET DATA TYPE "public"."enum_documents_language" USING "language"::"public"."enum_documents_language";`)
}
