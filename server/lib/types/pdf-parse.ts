/**
 * PDF parsing types and interfaces
 */

export interface PDFMetadata {
  [key: string]: unknown;
}

export interface PDFParseResult {
  numpages: number;
  numrender: number;
  info: PDFMetadata | null;
  metadata?: PDFMetadata | null;
  text: string;
  version: string | null;
}
