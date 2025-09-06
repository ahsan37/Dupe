/**
 * Query Error Handler
 * 
 * Centralized error handling for query operations
 */

import { NextResponse } from 'next/server';
import { corsHeaders } from '@/lib/api/cors';

export class QueryErrorHandler {
  
  /**
   * Handle query processing errors
   */
  static handleError(error: unknown, startTime?: number): NextResponse {
    console.error('[Query Error Handler] Request failed:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    const processingTime = startTime ? Date.now() - startTime : undefined;

    return NextResponse.json(
      { 
        error: errorMessage,
        ...(processingTime && { processing_time_ms: processingTime })
      },
      { status: 500, headers: corsHeaders }
    );
  }

  /**
   * Handle validation errors
   */
  static handleValidationError(errors: string[]): NextResponse {
    return NextResponse.json(
      { error: errors.join(', ') },
      { status: 400, headers: corsHeaders }
    );
  }

  /**
   * Handle authentication errors
   */
  static handleAuthError(message: string = 'Authorization required'): NextResponse {
    return NextResponse.json(
      { error: message },
      { status: 401, headers: corsHeaders }
    );
  }

  /**
   * Handle access denied errors
   */
  static handleAccessError(message: string): NextResponse {
    return NextResponse.json(
      { error: message },
      { status: 403, headers: corsHeaders }
    );
  }
}
