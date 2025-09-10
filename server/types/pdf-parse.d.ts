/**
 * TypeScript module declaration for pdf-parse library
 * 
 * This file must be in the root `types/` directory (not `lib/types/`) because:
 * 1. TypeScript's module resolution looks for .d.ts files in specific locations
 * 2. Module declarations (declare module) need to be at the project root level
 * 3. The `lib/types/` directory is for our application's internal type definitions
 * 4. The root `types/` directory is for external library type declarations
 * 
 * This separation follows TypeScript best practices:
 * - `/types/` = External library declarations and global type augmentations
 * - `/lib/types/` = Internal application type definitions and interfaces
 */

declare module 'pdf-parse/lib/pdf-parse' {
  interface PDFMetadata {
    [key: string]: unknown;
  }

  interface PDFParseResult {
    numpages: number;
    numrender: number;
    info: PDFMetadata | null;
    metadata?: PDFMetadata | null;
    text: string;
    version: string | null;
  }

  const pdfParse: (data: Buffer | Uint8Array) => Promise<PDFParseResult>;
  export = pdfParse;
}
