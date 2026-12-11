import { createApp } from "./app.js";
import { config } from "./config.js";

createApp().listen(config.port, () => {
  console.log(`API on http://localhost:${config.port}  (answers: ${config.anthropicKey ? "Claude" : "extractive mode, no ANTHROPIC_API_KEY"})`);
});
