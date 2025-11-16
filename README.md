# JogjaJS AI - Mastra RAG Application

[![Node.js](https://img.shields.io/badge/node-%3E%3D20.9.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-blue.svg)](https://www.typescriptlang.org/)
[![Mastra](https://img.shields.io/badge/Mastra-0.24.0-purple.svg)](https://mastra.ai/)

A production-ready AI application built with [Mastra](https://mastra.ai/) framework, demonstrating Retrieval-Augmented Generation (RAG), intelligent agents, workflow orchestration, and LLM evaluation capabilities.

## Overview

This project showcases how to build a complete AI-powered application with:

- **Document Intelligence**: Process and embed PDF, Markdown, and text documents for intelligent retrieval
- **RAG System**: Question-answering agent grounded in your knowledge base using Qdrant vector database
- **Multi-Agent Architecture**: Specialized agents for different tasks (RAG, weather, general assistance)
- **Workflow Orchestration**: Multi-step pipelines for document processing and task automation
- **LLM Evaluation**: Custom scorers to measure agent performance and accuracy

## Tech Stack

- **Runtime**: Node.js (>=20.9.0)
- **Package Manager**: PNPM
- **Language**: TypeScript 5.9.3
- **AI Framework**: Mastra 0.24.0
- **LLM Provider**: OpenAI (GPT-4o-mini, GPT-4.1-mini)
- **Embeddings**: OpenAI text-embedding-3-small (1536 dimensions)
- **Vector Database**: Qdrant (via Docker)
- **Agent Memory**: LibSQL (file-based storage)
- **Observability**: Built-in Mastra observability + Pino logging

## Requirements

Before getting started, ensure you have:

- **Node.js** >= 20.9.0 ([Download](https://nodejs.org/))
- **PNPM** package manager ([Installation](https://pnpm.io/installation))
- **Docker** and **Docker Compose** (for Qdrant vector database)
- **OpenAI API Key** ([Get one here](https://platform.openai.com/api-keys))

## Installation & Setup

### 1. Clone the Repository

```bash
git clone <repository-url>
cd jogjajs-ai
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment Variables

Copy the example environment file and add your API keys:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Required: Your OpenAI API key
OPENAI_API_KEY=sk-your-openai-api-key-here

# Qdrant Configuration
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=  # Optional for local development
```

### 4. Start Qdrant Vector Database

Start the Qdrant container using Docker Compose:

```bash
docker compose up -d
```

This will:
- Start Qdrant on port 6333 (HTTP API) and 6334 (gRPC)
- Create persistent storage in a Docker volume
- Enable the Qdrant dashboard at http://localhost:6333/dashboard

Verify Qdrant is running:
```bash
curl http://localhost:6333/health
```

### 5. Start Development Server

```bash
pnpm run dev
```

The Mastra development server will start with hot-reload enabled, allowing you to interact with agents and workflows.

## Development Commands

| Command | Description |
|---------|-------------|
| `pnpm run dev` | Start Mastra development server with hot reload |
| `pnpm run build` | Build the application for production |
| `pnpm run start` | Start the production server |

## AI Agents

This application includes three specialized AI agents, each designed for specific tasks:

### 1. RAG Document Agent (`ragDocAgent`)

**Purpose**: Answer questions based on your embedded document knowledge base

**Model**: `openai/gpt-4.1-mini`

**Key Features**:
- Retrieves relevant context from Qdrant vector database using `ragDocQueryTool`
- Grounds all answers in source documents - never makes up information
- Bilingual support (Indonesian and English)
- Maintains conversation history with LibSQL memory storage
- Refuses to answer questions outside the knowledge base scope

**Use Cases**:
- Technical documentation Q&A
- Research paper analysis
- Knowledge base search and retrieval
- Domain-specific question answering

**How It Works**:
1. User asks a question
2. Agent searches the vector database for relevant document chunks
3. Agent synthesizes an answer based on retrieved sources
4. Response is grounded in actual document content

**Location**: `src/mastra/agents/rag-doc-agent.ts`

### 2. Weather Agent (`weatherAgent`)

**Purpose**: Provide weather information and activity suggestions

**Model**: `openai/gpt-4o-mini`

**Key Features**:
- Fetches real-time weather data via `weatherTool` (Open-Meteo API)
- Suggests activities based on weather conditions
- Includes custom evaluation scorers:
  - **Tool Call Appropriateness**: Validates correct tool usage
  - **Completeness**: Ensures responses are comprehensive
  - **Translation**: Checks location name translation quality
- Maintains conversation context with memory

**Use Cases**:
- Weather forecasts for any location
- Activity planning based on weather
- Travel recommendations

**Location**: `src/mastra/agents/weather-agent.ts`

### 3. Helpful Assistant (`helpfullAssistant`)

**Purpose**: General-purpose conversational assistant

**Model**: `openai/gpt-5-mini`

**Key Features**:
- Friendly, welcoming tone
- Working memory enabled to track user information and preferences
- Multilingual support (responds in user's language)
- Saves important notes and interests

**Use Cases**:
- General conversation
- Task assistance
- Information lookup

**Location**: `src/mastra/agents/helpfull-assistant.ts`

## Document Embedding & RAG Workflow

The `embedDocWorkflow` is a 4-step pipeline that processes documents and makes them searchable via the RAG agent.

### Workflow Architecture

```
Document (PDF/MD/TXT) → Read → Chunk → Embed → Store in Qdrant → Query via RAG Agent
```

### Step-by-Step Process

#### Step 1: Read File (`read-file`)

**What it does**: Reads and extracts content from various file formats

**Supported formats**:
- **PDF** - Converted to markdown using `markitdown-ts`
- **Markdown** (.md, .markdown)
- **Plain Text** (.txt)

**Input**:
```typescript
{
  filePath: string  // Relative (./sources/file.pdf) or absolute path
}
```

**Output**:
```typescript
{
  content: string           // Extracted text content
  fileType: "pdf" | "markdown" | "text"
  outputType: "string" | "markdown"
  metadata: {
    fileName: string
    filePath: string
    fileSize: number
    processedAt: string
  }
}
```

**Location**: `src/mastra/utils/file-processor.ts`

#### Step 2: Chunk Document (`chunk-document`)

**What it does**: Splits the document into smaller, overlapping chunks for better retrieval

**Chunking Strategy**: Recursive
- **Max Size**: 512 characters per chunk
- **Overlap**: 50 characters (preserves context between chunks)
- **Separators**: `["\n\n", "\n", " "]` (paragraph, line, word breaks)

**Why chunking matters**:
- LLMs have context limits
- Smaller chunks improve retrieval precision
- Overlap ensures no information is lost at boundaries

**Implementation**:
```typescript
const doc = MDocument.fromMarkdown(content, metadata);  // or fromText()
const chunks = await doc.chunk({
  strategy: "recursive",
  maxSize: 512,
  overlap: 50,
  separators: ["\n\n", "\n", " "],
});
```

#### Step 3: Generate Embeddings (`generate-embeddings`)

**What it does**: Converts text chunks into vector embeddings

**Model**: OpenAI `text-embedding-3-small`
- **Dimensions**: 1536
- **Cost-effective** and **fast**
- Good balance between quality and performance

**Process**:
```typescript
const { embeddings } = await embedMany({
  model: openai.embedding("text-embedding-3-small"),
  values: chunks.map(chunk => chunk.text),
});
```

**Output**: Array of 1536-dimensional vectors, one per chunk

#### Step 4: Store in Qdrant (`store-in-qdrant`)

**What it does**: Stores embeddings and metadata in Qdrant vector database

**Configuration**:
- **Collection Name**: `embedding-docs`
- **Dimension**: 1536 (matches embedding model)
- **Metadata**: Includes original text, filename, file path, and chunk metadata

**Process**:
```typescript
await qdrantVector.upsert({
  indexName: "embedding-docs",
  vectors: embeddings,
  metadata: chunks.map(chunk => ({
    text: chunk.text,
    ...chunk.metadata,
  })),
});
```

### How to Use the Workflow

#### 1. Add Documents to Process

Place your documents in the `sources/` directory:

```bash
sources/
├── jurnal-aquapronic.pdf
├── ternak-lele-isbn.pdf
└── your-document.pdf
```

#### 2. Run the Workflow

Start the Mastra dev server:

```bash
pnpm run dev
```

Execute the workflow through the Mastra interface or programmatically:

```typescript
// Example: Embed a document
await mastra.workflows.embedDocWorkflow.execute({
  filePath: "jurnal-aquapronic.pdf"  // Just the filename if in sources/
});

// Or with relative path
await mastra.workflows.embedDocWorkflow.execute({
  filePath: "./sources/your-document.pdf"
});
```

#### 3. Query via RAG Agent

Once documents are embedded, query them using the RAG agent:

```typescript
const response = await mastra.agents.ragDocAgent.generate([
  {
    role: "user",
    content: "Apa itu aquaponik?"
  }
]);
```

The agent will:
1. Use `ragDocQueryTool` to search the vector database
2. Retrieve relevant chunks from embedded documents
3. Generate an answer grounded in the sources

### Example Documents

This repository includes sample PDF documents in the `sources/` directory:
- `jurnal-aquapronic.pdf` - Aquaponics research paper
- `ternak-lele-isbn.pdf` - Catfish farming guide

These demonstrate the RAG system's capability to answer domain-specific questions.

## Workflows

This application includes two workflows demonstrating different use cases:

### 1. Document Embedding Workflow (`embedDocWorkflow`)

**Purpose**: Process and embed documents for RAG retrieval

**Steps**: Read File → Chunk → Embed → Store in Qdrant

**Location**: `src/mastra/workflows/embed-doc-workflow.ts`

**Detailed explanation**: See [Document Embedding & RAG Workflow](#document-embedding--rag-workflow) section above

### 2. Weather Workflow (`weatherWorkflow`)

**Purpose**: Fetch weather forecast and suggest activities

**Steps**:
1. **Fetch Weather** - Get forecast from Open-Meteo API
2. **Plan Activities** - Use weather agent to suggest activities

**Location**: `src/mastra/workflows/weather-workflow.ts`

## Project Structure

```
jogjajs-ai/
├── src/
│   └── mastra/
│       ├── index.ts                 # Main Mastra instance (registers all components)
│       ├── agents/                  # AI Agents
│       │   ├── rag-doc-agent.ts    # RAG agent for knowledge base Q&A
│       │   ├── weather-agent.ts    # Weather and activity suggestions
│       │   └── helpfull-assistant.ts # General-purpose assistant
│       ├── workflows/               # Multi-step orchestrations
│       │   ├── embed-doc-workflow.ts # Document embedding pipeline
│       │   └── weather-workflow.ts   # Weather + activity planning
│       ├── tools/                   # Reusable functions for agents
│       │   ├── rag-doc-tool.ts     # Vector query tool for RAG
│       │   └── weather-tool.ts     # Weather API integration
│       ├── scorers/                 # Evaluation metrics
│       │   └── weather-scorer.ts   # Custom scorers for weather agent
│       ├── vectors/                 # Vector store configurations
│       │   └── qdrant-vector.ts    # Qdrant connection & setup
│       └── utils/                   # Utility functions
│           └── file-processor.ts   # PDF/MD/TXT file processing
├── sources/                         # Documents for RAG embedding
│   ├── jurnal-aquapronic.pdf
│   └── ternak-lele-isbn.pdf
├── docker-compose.yml               # Qdrant container setup
├── .env.example                     # Environment variable template
├── package.json                     # Dependencies and scripts
└── README.md                        # This file
```

### Key Files

- **`src/mastra/index.ts`**: Central Mastra configuration - registers all agents, workflows, tools, scorers, and vector stores
- **`src/mastra/vectors/qdrant-vector.ts`**: Qdrant connection configuration and collection initialization
- **`src/mastra/utils/file-processor.ts`**: Handles PDF, Markdown, and text file processing using `markitdown-ts`
- **`docker-compose.yml`**: Defines Qdrant vector database service with persistent storage

## Tools

Tools are reusable functions that agents can call to perform specific tasks:

### 1. RAG Document Query Tool (`ragDocQueryTool`)

**Purpose**: Search the vector database for relevant document chunks

**Type**: Vector Query Tool

**Configuration**:
- Vector Store: Qdrant (`qdrantVector`)
- Index: `embedding-docs`
- Embedding Model: OpenAI `text-embedding-3-small`

**Used by**: `ragDocAgent`

**Location**: `src/mastra/tools/rag-doc-tool.ts`

### 2. Weather Tool (`weatherTool`)

**Purpose**: Fetch current weather data for a location

**API**: Open-Meteo (free, no API key required)

**Input**: Location name (city)

**Output**: Temperature, humidity, wind speed, conditions, etc.

**Used by**: `weatherAgent`

**Location**: `src/mastra/tools/weather-tool.ts`

## Scorers & Evaluation

The weather agent includes custom scorers for evaluation:

### 1. Tool Call Appropriateness Scorer

Validates that the agent calls the `weatherTool` correctly when needed.

### 2. Completeness Scorer

Ensures responses contain all relevant weather information.

### 3. Translation Scorer

Custom LLM-judged scorer that checks if non-English location names are correctly translated.

**How it works**:
- Uses GPT-4o-mini as a judge
- Evaluates if user mentions non-English location
- Checks if agent translated it correctly
- Returns score 0-1 with explanation

**Location**: `src/mastra/scorers/weather-scorer.ts`

**Sampling**: All scorers run on 100% of requests (ratio: 1)

## Deployment

Mastra supports multiple deployment options based on your infrastructure needs:

### Option 1: Mastra Cloud (Recommended for Quick Start)

Fully-managed platform with:
- GitHub integration
- Automatic deployments on push
- Built-in observability and monitoring
- Agent testing interface
- Custom domains

[Learn more about Mastra Cloud](https://mastra.ai/docs/deployment/mastra-cloud/overview)

### Option 2: Self-Hosted Server

Deploy as a standard Node.js HTTP server:

```bash
# Build the application
pnpm run build

# Start production server
pnpm run start
```

**Requirements**:
- Node.js runtime
- Qdrant instance (self-hosted or cloud)
- Environment variables configured

### Option 3: Web Framework Integration

Integrate with Next.js, Astro, or other frameworks:

- Unified frontend + backend codebase
- Framework-specific deployment optimizations
- See [Mastra Web Framework docs](https://mastra.ai/docs/frameworks/web-frameworks/next-js)

### Option 4: Serverless Platforms

Deploy to Vercel, Netlify, or Cloudflare Workers:

- Platform-specific deployers available
- Automatic scaling
- Simplified deployment process

**Deployment Checklist**:
- [ ] Set environment variables (`OPENAI_API_KEY`, `QDRANT_URL`)
- [ ] Deploy or configure Qdrant instance
- [ ] Configure LibSQL storage (change from `:memory:` to persistent if needed)
- [ ] Run `pnpm run build`
- [ ] Deploy to your chosen platform

## Observability & Monitoring

This application includes built-in observability features:

### Logging

**Logger**: Pino (configured in `src/mastra/index.ts`)
- Log level: `info`
- JSON-formatted logs
- Timestamps and structured data

### Observability

**Default Exporter**: Enabled
- Traces AI agent interactions
- Tracks workflow executions
- Monitors tool calls and embeddings
- Export to observability platforms (optional)

### Storage

**Observability Storage**: In-memory (`:memory:`)
- Stores traces and scores
- For persistence, change to `file:../mastra.db` in `src/mastra/index.ts`

## Key Features Explained

### RAG (Retrieval-Augmented Generation)

RAG improves LLM accuracy by grounding responses in real documents:

1. **Documents are embedded** into vectors and stored in Qdrant
2. **User asks a question** to the RAG agent
3. **Agent searches** for relevant document chunks using semantic similarity
4. **Agent generates answer** based on retrieved context
5. **Response is grounded** in actual source material, not hallucinated

**Benefits**:
- Reduces hallucinations
- Provides citations and sources
- Keeps information up-to-date (just re-embed new docs)
- Domain-specific knowledge without fine-tuning

### Agent Memory

Agents maintain conversation history using LibSQL storage:

**Storage Location**: `../mastra.db` (relative to `.mastra/output` directory)

**Features**:
- Persistent conversation history
- Working memory (for `helpfullAssistant`)
- Last N messages retrieval

**Configuration**:
```typescript
memory: new Memory({
  storage: new LibSQLStore({
    url: "file:../mastra.db",
  }),
  options: {
    lastMessages: 5,  // Retrieve last 5 messages
    workingMemory: {
      enabled: true,  // Enable structured memory
    },
  },
})
```

### Vector Database (Qdrant)

Qdrant stores document embeddings for fast similarity search:

**Why Qdrant**:
- Fast vector similarity search
- Metadata filtering
- Scalable (millions of vectors)
- Open-source with Docker support

**Collection**: `embedding-docs`
**Dimensions**: 1536 (OpenAI text-embedding-3-small)
**Dashboard**: http://localhost:6333/dashboard

## Troubleshooting

### Qdrant Connection Issues

**Error**: Cannot connect to Qdrant

**Solution**:
```bash
# Check if Qdrant is running
docker ps | grep qdrant

# If not running, start it
docker compose up -d

# Check logs
docker logs qdrant-jogjajs
```

### OpenAI API Errors

**Error**: Invalid API key

**Solution**:
- Verify `OPENAI_API_KEY` in `.env`
- Ensure key has sufficient credits
- Check key format: `sk-...`

### File Not Found Errors

**Error**: File not found when embedding documents

**Solution**:
- Ensure files are in `sources/` directory
- Use relative paths: `"filename.pdf"` or `"./sources/filename.pdf"`
- Check file permissions

### Memory/Storage Issues

**Issue**: Agent doesn't remember conversation history

**Solution**:
- Check LibSQL database path in agent configuration
- Verify `.mastra/output/` directory exists
- Change storage from `:memory:` to `file:../mastra.db` for persistence

## Contributing

Contributions are welcome! Please feel free to submit issues or pull requests.

## License

[Add your license here]

## Resources

- [Mastra Documentation](https://mastra.ai/docs)
- [Mastra Examples](https://github.com/mastra-ai/mastra/tree/main/examples)
- [Qdrant Documentation](https://qdrant.tech/documentation/)
- [OpenAI API Reference](https://platform.openai.com/docs/api-reference)

---

Built with [Mastra](https://mastra.ai/) - The TypeScript AI Framework
