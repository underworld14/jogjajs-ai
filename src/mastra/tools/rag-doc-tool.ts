import { openai } from "@ai-sdk/openai";
import { createVectorQueryTool } from "@mastra/rag";
import { EMBEDDING_DOCS_COLLECTION_NAME } from "../vectors/qdrant-vector";

export const ragDocQueryTool = createVectorQueryTool({
  vectorStoreName: "qdrantVector",
  indexName: EMBEDDING_DOCS_COLLECTION_NAME,
  model: openai.embedding("text-embedding-3-small"),
  includeSources: false,
});
