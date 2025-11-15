# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Mastra-based AI application demonstrating agents, workflows, tools, scorers, and RAG capabilities for document processing.

**Tech Stack**: Nodejs + PNPM Package manager + TypeScript + Mastra framework + Qdrant vector database

## IMPORTANT: Working with Mastra Framework

**🚨 CRITICAL RULE: Always use Mastra MCP for framework guidance**

This project uses the Mastra framework. When working with Mastra components (agents, workflows, tools, RAG, etc.):

1. **ALWAYS use the Mastra MCP tools** to get current documentation and best practices
2. **DO NOT rely on general knowledge** about Mastra - APIs may have changed
3. **Available MCP tools**:
   - `mcp__mastra__mastraDocs` - Official Mastra documentation
   - `mcp__mastra__mastraExamples` - Code examples
   - `mcp__mastra__mastraChanges` - Changelog and version updates

**MCP is already configured** in `.mcp.json` and connected.

## Development Commands

- `pnpm run dev` - Start Mastra development server with hot reload
- `pnpm run build` - Build the application
- `pnpm run start` - Start production server
- `pnpm install` or `pnpm add <package>` - Install dependencies

## Architecture Overview

### Core Structure
- **src/mastra/index.ts** - Main Mastra instance (registers all components)
- **src/mastra/agents/** - AI agents with tools and memory
- **src/mastra/workflows/** - Multi-step orchestrations
- **src/mastra/tools/** - Reusable functions for agents
- **src/mastra/scorers/** - Evaluation metrics
- **src/mastra/vectors/** - Vector store configurations
- **src/mastra/utils/** - Utility functions (file processing, etc.)

### Storage
- Main storage: In-memory (`:memory:`) for observability/scores
- Agent memory: File-based (`file:../mastra.db`) - paths relative to `.mastra/output`

## RAG System (Project-Specific Implementation)

### Qdrant Vector Database
```bash
# Start Qdrant
docker compose up -d

# Access dashboard
http://localhost:6333/dashboard
```

**Configuration**:
- Collection: `embedding-docs`
- Dimension: 1536 (OpenAI text-embedding-3-small)
- Ports: 6333 (HTTP), 6334 (gRPC)

### Document Embedding Workflow

**File**: `src/mastra/workflows/embed-doc-workflow.ts`

Processes documents in 4 steps:
1. **Read File** - Supports PDF, Markdown, Text
2. **Chunk Document** - Recursive strategy (512 chars, 50 overlap)
3. **Generate Embeddings** - OpenAI text-embedding-3-small
4. **Store in Qdrant** - With full metadata

## Important Notes

- **MCP**: Always use Mastra MCP tools for framework documentation

## Quick Reference

### Adding Components to Mastra
1. Create file in appropriate `src/mastra/*` directory
2. Export the component
3. Register in `src/mastra/index.ts`
4. **Use Mastra MCP** for API details and best practices

### Environment Variables
- `OPENAI_API_KEY` - Required for embeddings and agents
- `QDRANT_URL` - Qdrant connection (default: http://localhost:6333)
- `QDRANT_API_KEY` - Optional for local development
