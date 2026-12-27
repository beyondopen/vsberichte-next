import * as migration_20260316_192047 from './20260316_192047';
import * as migration_20260316_210055 from './20260316_210055';
import * as migration_20260316_213516 from './20260316_213516';
import * as migration_20260316_213939 from './20260316_213939';
import * as migration_20261108_212732_payload_3_93 from './20261108_212732_payload_3_93';
import * as migration_20261208_130931_import_news from './20261208_130931_import_news';
import * as migration_20261208_142315_prefix_search from './20261208_142315_prefix_search';
import * as migration_20261208_143652_import_pages from './20261208_143652_import_pages';
import * as migration_20261208_145339_document_language from './20261208_145339_document_language';
import * as migration_20261208_145857_document_language_code from './20261208_145857_document_language_code';
import * as migration_20261208_151444_unique_edition from './20261208_151444_unique_edition';
import * as migration_20261208_175500_document_revisions from './20261208_175500_document_revisions';
import * as migration_20261208_203000_document_sources from './20261208_203000_document_sources';
import * as migration_20261227_011500_legal_pages from './20261227_011500_legal_pages';

export const migrations = [
  {
    up: migration_20260316_192047.up,
    down: migration_20260316_192047.down,
    name: '20260316_192047',
  },
  {
    up: migration_20260316_210055.up,
    down: migration_20260316_210055.down,
    name: '20260316_210055',
  },
  {
    up: migration_20260316_213516.up,
    down: migration_20260316_213516.down,
    name: '20260316_213516',
  },
  {
    up: migration_20260316_213939.up,
    down: migration_20260316_213939.down,
    name: '20260316_213939',
  },
  {
    up: migration_20261108_212732_payload_3_93.up,
    down: migration_20261108_212732_payload_3_93.down,
    name: '20261108_212732_payload_3_93',
  },
  {
    up: migration_20261208_130931_import_news.up,
    down: migration_20261208_130931_import_news.down,
    name: '20261208_130931_import_news',
  },
  {
    up: migration_20261208_142315_prefix_search.up,
    down: migration_20261208_142315_prefix_search.down,
    name: '20261208_142315_prefix_search',
  },
  {
    up: migration_20261208_143652_import_pages.up,
    down: migration_20261208_143652_import_pages.down,
    name: '20261208_143652_import_pages',
  },
  {
    up: migration_20261208_145339_document_language.up,
    down: migration_20261208_145339_document_language.down,
    name: '20261208_145339_document_language',
  },
  {
    up: migration_20261208_145857_document_language_code.up,
    down: migration_20261208_145857_document_language_code.down,
    name: '20261208_145857_document_language_code',
  },
  {
    up: migration_20261208_151444_unique_edition.up,
    down: migration_20261208_151444_unique_edition.down,
    name: '20261208_151444_unique_edition'
  },
  {
    up: migration_20261208_175500_document_revisions.up,
    down: migration_20261208_175500_document_revisions.down,
    name: '20261208_175500_document_revisions',
  },
  {
    up: migration_20261208_203000_document_sources.up,
    down: migration_20261208_203000_document_sources.down,
    name: '20261208_203000_document_sources',
  },
  {
    up: migration_20261227_011500_legal_pages.up,
    down: migration_20261227_011500_legal_pages.down,
    name: '20261227_011500_legal_pages',
  },
];
