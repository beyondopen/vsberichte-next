import { Pool, types } from 'pg'

// DATE columns stay YYYY-MM-DD strings: a JS Date would shift them by the server's time zone.
types.setTypeParser(types.builtins.DATE, (value) => value)

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5433/postgres',
  max: 20,
  idleTimeoutMillis: 30000,
})

export default pool
