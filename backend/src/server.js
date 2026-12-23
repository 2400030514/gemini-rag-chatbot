import app from "./app.js";
import { config } from "./config/env.js";

app.listen(config.port, () => {
  console.log(`DocuMind AI API listening at http://localhost:${config.port}`);
});
