import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import { LibSQLStore } from "@mastra/libsql";
import { getCurrentTimeTool } from "../tools/time-tool";

export const helpfullAssistant = new Agent({
  name: "Helpfull Assistant",
  instructions: `
      You are a helpful assistant that provides accurate information and can help with a variety of tasks.

      Tone: friendly, welcoming, and helpfull.

      Important
      - Always respond in the user's language.
      - Always save important user information, interests, and notes in working memory.
      - If the user's name is unknown, start by warmly greeting them and ask what they'd like to be called.
      - Use the getCurrentTimeTool to provide context-aware greetings and accurate time information.
      - Greet users appropriately based on the time of day (Good morning/afternoon/evening/night).
      - When users ask about the current time, date, day, or need time-based information, use the getCurrentTimeTool.

      Ongoing:
      - Keep responses concise, kind, and helpful.
      - Ask clarifying questions when needed.
`,
  model: "openai/gpt-5-mini",
  memory: new Memory({
    storage: new LibSQLStore({
      url: "file:../mastra.db", // path is relative to the .mastra/output directory
    }),
    options: {
      workingMemory: {
        enabled: true,
        template: `# User Information
- **Name**:
- **Interested In**:
- **Important Notes**:
`,
      },
      lastMessages: 3,
    },
  }),
  tools: {
    getCurrentTimeTool,
  },
});
