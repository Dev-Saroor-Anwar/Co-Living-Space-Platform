import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";

// A throwaway in-memory PostgreSQL loaded with the real schema.sql. Tests use
// it in place of db/pool.js, so they need no database server and can never
// touch the one DATABASE_URL points at.
const db = new PGlite();
const schema = fs.readFileSync(new URL("../../src/db/schema.sql", import.meta.url), "utf8");

export const applySchema = () => db.exec(schema);
await applySchema();

export default {
  query: (text, params) => db.query(text, params),
  end: () => db.close()
};
