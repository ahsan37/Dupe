/**
 * Utility function to extract and log detailed error information from Graphlit API calls
 * @param error - The error object from a Graphlit API call
 * @param context - Context string to identify where the error occurred
 */
export function handleGraphlitError(error: unknown, context: string): void {
  console.error(`Graphlit ${context} error:`, error);
  
  if (error && typeof error === 'object' && 'networkError' in error) {
    const apolloError = error as { networkError?: { result?: { errors?: unknown[] } } };
    if (apolloError.networkError?.result?.errors) {
      console.error('Graphlit API Error Details:', JSON.stringify(apolloError.networkError.result.errors, null, 2));
    }
  }
  
  if (error && typeof error === 'object' && 'graphQLErrors' in error) {
    const apolloError = error as { graphQLErrors?: unknown[] };
    if (apolloError.graphQLErrors && apolloError.graphQLErrors.length > 0) {
      console.error('GraphQL Errors:', JSON.stringify(apolloError.graphQLErrors, null, 2));
    }
  }
} 