import 'graphlit-client'; // DO NOT REMOVE: This ensures we are augmenting the existing module

// Based on the GraphQL mutation IngestUri and observed usage
interface EntityReferenceInput {
  id?: string; // GraphQL ID can be string or number, typically string in JS
  name?: string;
}

// Define a more specific type for the response if known, otherwise use a general one
// Based on: ingestResponse?.ingestUri?.id
interface IngestUriResponsePayload {
  id?: string;
  name?: string;
  state?: string;
  type?: string;
  fileType?: string;
  mimeType?: string;
  uri?: string;
  collections?: EntityReferenceInput[];
  // Add other fields from the GraphQL mutation if needed
}

interface IngestUriMutationResponse {
  ingestUri?: IngestUriResponsePayload;
}

declare module 'graphlit-client' {
  // Assuming Graphlit is the class name, adjust if it's an interface
  // or if the client instance has a different type structure.
  interface Graphlit {
    ingestUri(options: {
      uri: string; // Corresponds to URL! which is a string
      name?: string;
      id?: string; // Corresponds to ID
      mimeType?: string;
      isSynchronous?: boolean;
      workflow?: EntityReferenceInput;
      collections?: EntityReferenceInput[]; // Must be an array of EntityReferenceInput
      observations?: any[]; // Use a more specific type if known (ObservationReferenceInput)
      correlationId?: string;
    }): Promise<IngestUriMutationResponse>; // Adjust Promise type based on actual response
  }
} 