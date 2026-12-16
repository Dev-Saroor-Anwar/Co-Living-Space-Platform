import pg from "pg";

const { Pool, types } = pg;

// Return DATE columns (OID 1082) as plain "YYYY-MM-DD" strings. By default pg
// turns them into JS Dates at local midnight, which serialize to the previous
// day in UTC for time zones ahead of UTC (e.g. 2027-01-15 -> 2027-01-14T18:30Z in IST).
types.setTypeParser(1082, (value) => value);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

export default pool;
