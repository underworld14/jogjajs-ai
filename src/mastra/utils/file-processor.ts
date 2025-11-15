import { extname, basename, resolve } from "path";
import { readFile, stat, access } from "fs/promises";
import { constants } from "fs";
import { MarkItDown } from "markitdown-ts";

export interface ProcessedFile {
  content: string;
  fileType: "pdf" | "markdown" | "text" | "unknown";
  outputType: "string" | "markdown";
  metadata: {
    fileName: string;
    filePath: string;
    fileSize: number;
    processedAt: string;
  };
}

/**
 * Read and extract text from a PDF file using markitdown-ts
 * Converts PDF content to markdown format
 */
export async function readPDF(filePath: string): Promise<string> {
  const markitdown = new MarkItDown();
  const result = await markitdown.convert(filePath);

  if (!result) {
    throw new Error(`Failed to convert PDF file: ${filePath}`);
  }

  return result.markdown;
}

/**
 * Read markdown file using Node.js fs API
 * Supports both relative (from project root) and absolute paths
 */
export async function readMarkdown(filePath: string): Promise<string> {
  return await readFile(filePath, "utf-8");
}

/**
 * Read text file using Node.js fs API
 * Supports both relative (from project root) and absolute paths
 */
export async function readText(filePath: string): Promise<string> {
  return await readFile(filePath, "utf-8");
}

/**
 * Detect file type from extension
 */
export function detectFileType(filePath: string): ProcessedFile["fileType"] {
  const ext = extname(filePath).toLowerCase();

  switch (ext) {
    case ".pdf":
      return "pdf";
    case ".md":
    case ".markdown":
      return "markdown";
    case ".txt":
      return "text";
    default:
      return "unknown";
  }
}

/**
 * Main entry point to process any supported file
 * Supports filenames (assumes sources/ folder), relative paths, or absolute paths
 * Examples:
 * - Filename: 'file.pdf' -> sources/file.pdf
 * - Relative: 'sources/file.pdf' or './sources/file.pdf'
 * - Absolute: '/full/path/to/file.pdf'
 */
export async function processFile(filePath: string): Promise<ProcessedFile> {
  // If it's just a filename (no path separators), assume it's in sources/ folder
  let pathToResolve = filePath;
  if (!filePath.includes("/") && !filePath.includes("\\")) {
    pathToResolve = `sources/${filePath}`;
  }

  // Determine the project root
  // When running in Mastra dev/build, cwd is .mastra/output, need to go up 2 levels
  const cwd = process.cwd();
  const projectRoot =
    cwd.endsWith(".mastra/output") || cwd.endsWith(".mastra\\output")
      ? resolve(cwd, "../../")
      : cwd;

  // Resolve relative paths from project root
  const resolvedPath = resolve(projectRoot, pathToResolve);

  // Check if file exists and is readable
  try {
    await access(resolvedPath, constants.R_OK);
  } catch (error) {
    throw new Error(
      `File not found or not readable: ${filePath}\n` +
        `Resolved to: ${resolvedPath}\n`
    );
  }

  const fileType = detectFileType(resolvedPath);
  let content: string;
  let outputType: ProcessedFile["outputType"] = "string";

  try {
    switch (fileType) {
      case "pdf":
        content = await readPDF(resolvedPath);
        outputType = "markdown";
        break;
      case "markdown":
        content = await readMarkdown(resolvedPath);
        break;
      case "text":
        content = await readText(resolvedPath);
        break;
      default:
        throw new Error(`Unsupported file type: ${extname(resolvedPath)}`);
    }

    // Get file size using Node.js fs API
    const fileStats = await stat(resolvedPath);
    const fileSize = fileStats.size;

    return {
      content,
      fileType,
      outputType,
      metadata: {
        fileName: basename(resolvedPath),
        filePath: resolvedPath,
        fileSize,
        processedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    throw new Error(`Failed to process file ${filePath}: ${error}`);
  }
}
