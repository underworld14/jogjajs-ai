import { QdrantVector } from "@mastra/qdrant";

const QDRANT_URL = process.env.QDRANT_URL || "http://localhost:6333";
const QDRANT_API_KEY = process.env.QDRANT_API_KEY;

// Create Qdrant vector store instance
export const qdrantVector = new QdrantVector({
  url: QDRANT_URL,
  ...(QDRANT_API_KEY && { apiKey: QDRANT_API_KEY }),
});

// Collection configuration
export const EMBEDDING_DOCS_COLLECTION_NAME = "embedding-docs";
export const EMBEDDING_DIMENSION = 1536; // for OpenAI text-embedding-3-small

/**
 * Initialize the Qdrant collection if it doesn't exist
 */
export async function initializeQdrantCollection(collectionName: string) {
  try {
    await qdrantVector.createIndex({
      indexName: collectionName,
      dimension: EMBEDDING_DIMENSION,
    });
    console.log(
      `Qdrant collection "${collectionName}" initialized successfully`
    );
  } catch (error) {
    // Collection might already exist
    console.log(
      `Qdrant collection "${collectionName}" already exists or error:`,
      error
    );
  }
}
