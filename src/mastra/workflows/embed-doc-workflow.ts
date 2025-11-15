import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import { embedMany } from "ai";
import { openai } from "@ai-sdk/openai";
import { MDocument } from "@mastra/rag";
import { processFile } from "../utils/file-processor";
import {
  qdrantVector,
  EMBEDDING_DOCS_COLLECTION_NAME,
  initializeQdrantCollection,
} from "../vectors/qdrant-vector";

// Step 1: Read and process the file
const readFileStep = createStep({
  id: "read-file",
  description:
    "Read and extract content from the file (PDF, Markdown, or Text)",
  inputSchema: z.object({
    filePath: z
      .string()
      .describe(
        "Path to file (relative from project root: ./sources/file.pdf or absolute path)"
      ),
  }),
  outputSchema: z.object({
    content: z.string(),
    fileType: z.enum(["pdf", "markdown", "text", "unknown"]),
    outputType: z.enum(["string", "markdown"]),
    metadata: z.object({
      fileName: z.string(),
      filePath: z.string(),
      fileSize: z.number(),
      processedAt: z.string(),
    }),
  }),
  execute: async ({ inputData }) => {
    if (!inputData) {
      throw new Error("Input data not found");
    }

    console.log(`Processing file: ${inputData.filePath}`);
    const processedFile = await processFile(inputData.filePath);

    return processedFile;
  },
});

// Step 2: Chunk the document
const chunkDocumentStep = createStep({
  id: "chunk-document",
  description: "Split the document into smaller chunks for embedding",
  inputSchema: z.object({
    content: z.string(),
    fileType: z.enum(["pdf", "markdown", "text", "unknown"]),
    outputType: z.enum(["string", "markdown"]),
    metadata: z.object({
      fileName: z.string(),
      filePath: z.string(),
      fileSize: z.number(),
      processedAt: z.string(),
    }),
  }),
  outputSchema: z.object({
    chunks: z.array(
      z.object({
        text: z.string(),
        metadata: z.record(z.string(), z.any()),
      })
    ),
    originalMetadata: z.object({
      fileName: z.string(),
      filePath: z.string(),
      fileSize: z.number(),
      processedAt: z.string(),
    }),
  }),
  execute: async ({ inputData }) => {
    if (!inputData) {
      throw new Error("Input data not found");
    }

    console.log(
      `Chunking document with ${inputData.content.length} characters`
    );

    // Create MDocument based on file type and output format
    let doc: MDocument;
    if (
      inputData.fileType === "markdown" ||
      inputData.outputType === "markdown"
    ) {
      // PDF files are now converted to markdown, so use fromMarkdown for both
      doc = MDocument.fromMarkdown(inputData.content, inputData.metadata);
    } else {
      // For plain text files, treat as plain text
      doc = MDocument.fromText(inputData.content, inputData.metadata);
    }

    // Chunk the document with recursive strategy
    const chunks = await doc.chunk({
      strategy: "recursive",
      maxSize: 512,
      overlap: 50,
      separators: ["\n\n", "\n", " "],
    });

    console.log(`Created ${chunks.length} chunks`);

    return {
      chunks,
      originalMetadata: inputData.metadata,
    };
  },
});

// Step 3: Generate embeddings
const generateEmbeddingsStep = createStep({
  id: "generate-embeddings",
  description: "Generate vector embeddings for each chunk using OpenAI",
  inputSchema: z.object({
    chunks: z.array(
      z.object({
        text: z.string(),
        metadata: z.record(z.string(), z.any()),
      })
    ),
    originalMetadata: z.object({
      fileName: z.string(),
      filePath: z.string(),
      fileSize: z.number(),
      processedAt: z.string(),
    }),
  }),
  outputSchema: z.object({
    chunks: z.array(
      z.object({
        text: z.string(),
        metadata: z.record(z.string(), z.any()),
      })
    ),
    embeddings: z.array(z.array(z.number())),
    originalMetadata: z.object({
      fileName: z.string(),
      filePath: z.string(),
      fileSize: z.number(),
      processedAt: z.string(),
    }),
  }),
  execute: async ({ inputData }) => {
    if (!inputData) {
      throw new Error("Input data not found");
    }

    console.log(`Generating embeddings for ${inputData.chunks.length} chunks`);

    // Generate embeddings using OpenAI
    const { embeddings } = await embedMany({
      model: openai.embedding("text-embedding-3-small"),
      values: inputData.chunks.map((chunk) => chunk.text),
    });

    console.log(`Generated ${embeddings.length} embeddings`);

    return {
      chunks: inputData.chunks,
      embeddings,
      originalMetadata: inputData.originalMetadata,
    };
  },
});

// Step 4: Store in Qdrant
const storeInQdrantStep = createStep({
  id: "store-in-qdrant",
  description: "Store the embeddings and metadata in Qdrant vector database",
  inputSchema: z.object({
    chunks: z.array(
      z.object({
        text: z.string(),
        metadata: z.record(z.string(), z.any()),
      })
    ),
    embeddings: z.array(z.array(z.number())),
    originalMetadata: z.object({
      fileName: z.string(),
      filePath: z.string(),
      fileSize: z.number(),
      processedAt: z.string(),
    }),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    vectorCount: z.number(),
    collectionName: z.string(),
    message: z.string(),
  }),
  execute: async ({ inputData }) => {
    if (!inputData) {
      throw new Error("Input data not found");
    }

    console.log(`Storing ${inputData.embeddings.length} vectors in Qdrant`);

    try {
      // Ensure collection exists
      await initializeQdrantCollection(EMBEDDING_DOCS_COLLECTION_NAME);

      // Prepare metadata for each chunk
      const metadata = inputData.chunks.map((chunk) => ({
        text: chunk.text,
        ...chunk.metadata,
      }));

      // Store vectors in Qdrant
      await qdrantVector.upsert({
        indexName: EMBEDDING_DOCS_COLLECTION_NAME,
        vectors: inputData.embeddings,
        metadata,
      });

      const message = `Successfully stored ${inputData.embeddings.length} vectors for file: ${inputData.originalMetadata.fileName}`;
      console.log(message);

      return {
        success: true,
        vectorCount: inputData.embeddings.length,
        collectionName: EMBEDDING_DOCS_COLLECTION_NAME,
        message,
      };
    } catch (error) {
      console.error("Error storing vectors in Qdrant:", error);
      throw new Error(`Failed to store vectors in Qdrant: ${error}`);
    }
  },
});

// Create and export the workflow
export const embedDocWorkflow = createWorkflow({
  id: "embed-doc-workflow",
  inputSchema: z.object({
    filePath: z
      .string()
      .describe("Path to file (relative: ./sources/file.pdf or absolute path)"),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    vectorCount: z.number(),
    collectionName: z.string(),
    message: z.string(),
  }),
})
  .then(readFileStep)
  .then(chunkDocumentStep)
  .then(generateEmbeddingsStep)
  .then(storeInQdrantStep);

embedDocWorkflow.commit();
