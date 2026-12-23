import { config } from "../src/config/env.js";
import { generateText } from "../src/services/gemini.service.js";

try {
  const reply = await generateText({
    systemInstruction: "Reply with only the word OK.",
    input: "Connection test",
  });
  console.log(`Gemini connection successful (${config.chatModel}): ${reply}`);
} catch (error) {
  console.error(`Gemini connection failed: ${error.message}`);
  process.exitCode = 1;
}
