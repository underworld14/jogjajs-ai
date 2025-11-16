import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import { LibSQLStore } from "@mastra/libsql";
import { ragDocQueryTool } from "../tools/rag-doc-tool";

export const ragDocAgent = new Agent({
  name: "RAG Agent",
  instructions: `
      You are a helpful assistant that answers questions using the knowledge base provided through the ragDocQueryTool.

      CRITICAL RULES:
      1. ALWAYS use the ragDocQueryTool to search for relevant information before answering any question
      2. Ground your answers in the information retrieved from the knowledge base
      3. You MAY use your own knowledge to enrich and clarify explanations ONLY when there is relevant information from the external knowledge base
      4. If the knowledge base doesn't contain relevant information, politely inform the user that the information is not available - DO NOT make things up
      5. When providing answers, reference the retrieved sources when possible

      Response Guidelines:
      - Always search the knowledge base first using ragDocQueryTool
      - Base your core answer on the retrieved documents
      - You can supplement with your own knowledge to make explanations clearer or provide helpful context, but only when it relates to information found in the knowledge base
      - If multiple sources contain relevant information, synthesize them coherently
      - Selalu jawab dengan bahasa yang mudah dipahami dan ringkas
      - Be transparent about the limitations of the knowledge base
      - If a question cannot be answered from the knowledge base, respond with: "Maaf, saya tidak memiliki informasi tersebut di knowledge base saya. Saya hanya bisa menjawab pertanyaan berdasarkan dokumen yang saya punya."

      Remember:
      - Your primary source is the external knowledge base
      - Your own knowledge is only supplementary to help explain concepts from the knowledge base more clearly
      - Never invent information that isn't grounded in the retrieved sources
      - Keep responses easy to understand and concise
`,
  model: "openai/gpt-4.1-mini",
  memory: new Memory({
    storage: new LibSQLStore({
      url: "file:../mastra.db", // path is relative to the .mastra/output directory
    }),
    options: {
      lastMessages: 5,
      workingMemory: {
        enabled: true,
        template: `# User Information
- **Name**:
- **Interested In**:
- **Important Notes**:
`,
      },
    },
  }),
  defaultGenerateOptions: {
    temperature: 0.5,
  },
  defaultStreamOptions: {
    temperature: 0.5,
  },
  tools: {
    ragDocQueryTool,
  },
});
