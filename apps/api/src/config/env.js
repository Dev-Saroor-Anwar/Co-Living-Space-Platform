// Loads the root .env file. Import this module FIRST in every entry point:
// ESM imports are hoisted, so calling dotenv.config() in the entry file body
// runs only after modules such as db/pool.js have already read process.env.
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });
