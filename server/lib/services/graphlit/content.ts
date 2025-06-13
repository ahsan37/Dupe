import { graphlit } from './client';
import { handleGraphlitError } from './utils';

/**
 * Directly upload file to Graphlit using base64 encoding
 * 
 * @param file - The file to upload
 * @param sanitizedFileName - Sanitized filename
 * @param graphlitCollectionId - Graphlit collection ID
 * @returns Graphlit content ID
 */
export async function ingestFileToGraphlit(
  file: File,
  sanitizedFileName: string,
  graphlitCollectionId: string
): Promise<string> {
  console.log(`Ingesting file to Graphlit: ${sanitizedFileName}`);
  
  try {
    // Convert file to base64 for direct upload
    const fileBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(fileBuffer).toString('base64');
    
    // Call graphlit-client with individual parameters (correct format)
    const clientResponse = await graphlit.ingestEncodedFile(
      sanitizedFileName,    // name parameter
      base64Data,          // data parameter
      file.type || 'application/octet-stream', // mimeType parameter
      undefined,           // fileCreationDate (optional)
      undefined,           // fileModifiedDate (optional)
      undefined,           // id (optional)
      false,               // isSynchronous (optional)
      undefined,           // workflow (optional)
      [{ id: graphlitCollectionId }], // collections (optional)
      undefined,           // observations (optional)
      undefined            // correlationId (optional)
    );
    
    if (!clientResponse?.ingestEncodedFile?.id) {
      throw new Error('Graphlit ingestion failed - no content ID returned');
    }
    
    console.log(`Graphlit ingestion successful: ${clientResponse.ingestEncodedFile.id}`);
    return clientResponse.ingestEncodedFile.id;
    
  } catch (error: unknown) {
    handleGraphlitError(error, 'file ingestion');
    throw error;
  }
}

/**
 * Ingest text directly to Graphlit
 * 
 * @param text - The text content to ingest
 * @param title - Title for the text content (optional)
 * @param graphlitCollectionId - Graphlit collection ID
 * @returns Graphlit content ID
 */
export async function ingestTextToGraphlit(
  text: string,
  title: string | undefined,
  graphlitCollectionId: string
): Promise<string> {
  const displayTitle = title || 'Untitled Text';
  console.log(`Ingesting text to Graphlit: ${displayTitle}`);
  
  try {
    // Call graphlit-client ingestText mutation
    const clientResponse = await graphlit.ingestText(
      text,                              // text parameter (required)
      displayTitle,                      // name parameter (optional)
      undefined,                         // textType (optional)
      undefined,                         // uri (optional)
      undefined,                         // id (optional)
      false,                             // isSynchronous (optional)
      undefined,                         // workflow (optional)
      [{ id: graphlitCollectionId }],   // collections (optional)
      undefined,                         // observations (optional)
      undefined                          // correlationId (optional)
    );
    
    if (!clientResponse?.ingestText?.id) {
      throw new Error('Graphlit text ingestion failed - no content ID returned');
    }
    
    console.log(`Graphlit text ingestion successful: ${clientResponse.ingestText.id}`);
    return clientResponse.ingestText.id;
    
  } catch (error: unknown) {
    handleGraphlitError(error, 'text ingestion');
    throw error;
  }
} 