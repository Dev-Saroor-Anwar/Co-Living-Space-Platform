import "./config/env.js";
import app from "./app.js";

const port = Number(process.env.PORT) || 4000;

app.listen(port, () => {
  console.log(`Co-Living API listening on http://localhost:${port}`);
});
