import "./config/env.js";
import { checkProductionEnv } from "./config/checkEnv.js";
import app from "./app.js";

const problems = checkProductionEnv();
if (problems.length > 0) {
  console.error("Refusing to start in production:\n - " + problems.join("\n - "));
  process.exit(1);
}

const port = Number(process.env.PORT) || 4000;

app.listen(port, () => {
  console.log(`Co-Living API listening on http://localhost:${port}`);
});
