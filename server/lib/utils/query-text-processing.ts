/**
 * Query Text Processing Utilities
 * 
 * Utilities for processing query text for search operations:
 * - Token extraction and filtering
 * - Query rewriting for sparse search
 * - Text matching with token patterns
 * - Identifier preservation for enterprise data
 */

const STOPWORDS = new Set([
  'the','a','an','and','or','but','of','in','on','at','to','for','from','with','by','as','is','are','was','were','be','been','being','it','this','that','these','those','i','you','he','she','we','they','them','his','her','their','our','your','who','what','when','where','why','how','which','about','tell','me','please','info','information','regarding'
]);


// Regex patterns for identifying structured data that should be preserved
const IDENTIFIER_PATTERNS = [
  /\b[A-Z]{2,}-\d+\b/g,           // Ticket IDs: JIRA-123, PROJ-456
  /\b\d{4}-\d{2}-\d{2}\b/g,       // Dates: 2024-01-15
  /\b[A-Z0-9]{3,}-[A-Z0-9]{3,}\b/g, // Product codes: ABC-123, SKU-XYZ
  /\b\w+@\w+\.\w+\b/g,            // Emails: user@domain.com
  /\bhttps?:\/\/[^\s]+\b/g,       // URLs
  /\b\/[\w\/.-]+\b/g,             // File paths: /path/to/file
  /\b\w+\.\w+\.\w+\b/g,           // Versions: 1.2.3, api.v2.endpoint
  /\b[A-Z]{2,}\d+\b/g,            // Codes: ABC123, XYZ789
  /\b\d+[A-Z]{2,}\b/g,            // Reverse codes: 123ABC
];

/**
 * Extract identifiers from text that should be preserved during processing
 */
function extractIdentifiers(text: string): { identifiers: string[], cleanText: string } {
  const identifiers: string[] = [];
  let cleanText = text;
  
  for (const pattern of IDENTIFIER_PATTERNS) {
    const matches = text.match(pattern);
    if (matches) {
      identifiers.push(...matches);
      cleanText = cleanText.replace(pattern, ' __IDENTIFIER__ ');
    }
  }
  
  return { identifiers: [...new Set(identifiers)], cleanText };
}

/**
 * Extract rare/meaningful tokens from a query string
 * Uses unified stopwords and preserves identifiers
 */
export function extractRareTokensFromQuery(query: string): string[] {
  if (!query?.trim()) return [];
  
  const { identifiers, cleanText } = extractIdentifiers(query);
  
  const tokens = cleanText
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .filter(t => t !== '__identifier__' && t.length >= 4 && !STOPWORDS.has(t));
  
  const allTokens = [...tokens, ...identifiers];
  
  return Array.from(new Set(allTokens)).slice(0, 8);
}


export function textContainsAnyToken(text: string, tokens: string[]): boolean {
  if (!text || tokens.length === 0) return false;
  
  for (const token of tokens) {
    const pattern = new RegExp(`\\b${escapeRegExp(token)}\\b`, 'i');
    if (pattern.test(text)) return true;
  }
  
  return false;
}


export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Rewrite query for sparse search optimization
 * Uses unified stopwords and preserves identifiers for enterprise data
 */
export function rewriteQueryForSparse(query: string): string {
  if (!query?.trim()) return '';
  
  const { identifiers, cleanText } = extractIdentifiers(query);
  
  // Process the clean text (without identifiers)
  const tokens = cleanText
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(token => 
      token && 
      token !== '__identifier__' &&
      !STOPWORDS.has(token)
    );
  
  // Combine filtered tokens with preserved identifiers
  const allTokens = [...tokens, ...identifiers];
  
  // If we have fewer than 2 meaningful tokens, return lightly normalized original
  if (allTokens.length < 2) {
    return query.toLowerCase().trim();
  }
  
  return allTokens.join(' ');
}

/**
 * Utility functions for extending the processing rules
 */
export const QueryProcessingConfig = {
  /**
   * Add custom identifier patterns for domain-specific entities
   */
  addIdentifierPattern(pattern: RegExp) {
    IDENTIFIER_PATTERNS.push(pattern);
  },
  
  /**
   * Add custom stopwords for domain-specific filtering
   */
  addStopwords(words: string[]) {
    words.forEach(word => STOPWORDS.add(word.toLowerCase()));
  },
  
  /**
   * Get current identifier patterns (for debugging/inspection)
   */
  getIdentifierPatterns() {
    return [...IDENTIFIER_PATTERNS];
  },
  
  /**
   * Get current stopwords (for debugging/inspection)
   */
  getStopwords() {
    return [...STOPWORDS];
  }
};
