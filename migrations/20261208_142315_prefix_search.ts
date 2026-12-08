import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * parse_websearch(config, query): websearch_to_tsquery with every lexeme as a prefix (`'antifa':*`),
 * so a term also finds compounds and inflections. From SQLAlchemy-Searchable 2.1.0, expressions.sql.
 *
 * Copyright (c) 2012, Konsta Vesterinen. All rights reserved. BSD-3-Clause:
 * Redistribution and use in source and binary forms, with or without modification, are permitted
 * provided that the following conditions are met: redistributions of source code must retain the
 * above copyright notice, this list of conditions and the following disclaimer; redistributions in
 * binary form must reproduce the same in the documentation and/or other materials provided with the
 * distribution; the names of the contributors may not be used to endorse or promote products derived
 * from this software without specific prior written permission. THIS SOFTWARE IS PROVIDED "AS IS",
 * WITHOUT ANY EXPRESS OR IMPLIED WARRANTIES; IN NO EVENT SHALL THE COPYRIGHT HOLDERS OR CONTRIBUTORS
 * BE LIABLE FOR ANY DAMAGES ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE OR REPLACE FUNCTION parse_websearch(config regconfig, search_query text)
    RETURNS tsquery AS $$
    SELECT
        string_agg(
            (
                CASE
                    WHEN position('''' IN words.word) > 0 THEN CONCAT(words.word, ':*')
                    ELSE words.word
                END
            ),
            ' '
        )::tsquery
    FROM (
        SELECT trim(
            regexp_split_to_table(
                websearch_to_tsquery(config, lower(search_query))::text,
                ' '
            )
        ) AS word
    ) AS words
    $$ LANGUAGE SQL IMMUTABLE;
  `)
  // Prefix lookups for autocomplete (LIKE 'abc%'); about 5 s on 6.8 M rows.
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS token_count_token_prefix_idx ON token_count (token text_pattern_ops);
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP INDEX IF EXISTS token_count_token_prefix_idx;`)
  await db.execute(sql`DROP FUNCTION IF EXISTS parse_websearch(regconfig, text);`)
}
