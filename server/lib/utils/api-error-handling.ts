import { NextResponse } from 'next/server';
import { corsHeaders } from '@/lib/api/cors';

/**
 * Common error response interface for API endpoints
 */
export interface ApiErrorResponse {
    error: string;
    [key: string]: unknown; // Allow additional properties like accessible_kb_count, etc.
}

/**
 * Common error handling function for API endpoints
 * Standardizes error logging, status code determination, and response formatting
 */
export function handleApiError(
    error: unknown,
    context: string,
    additionalErrorData?: Record<string, unknown>
): NextResponse<ApiErrorResponse> {
    console.error(`Error in ${context}:`, error);
    
    let errorMessage = 'An unexpected server error occurred.';
    let statusCode = 500;
    
    if (error instanceof Error) {
        errorMessage = error.message;
        
        // Categorize error types for appropriate status codes
        if (error.message.includes('not authenticated')) {
            statusCode = 401;
        } else if (
            error.message.includes('must be') || 
            error.message.includes('Invalid') ||
            error.message.includes('not provided') ||
            error.message.includes('Content-Type must be')
        ) {
            statusCode = 400;
        } else if (error.message.includes('Graphlit')) {
            statusCode = 502; // Bad Gateway for external service errors
        } else if (
            error.message.includes('Access denied') ||
            error.message.includes('not_kb_owner') ||
            error.message.includes('no_write_permission')
        ) {
            statusCode = 403;
        } else if (error.message.includes('not found')) {
            statusCode = 404;
        }
    }
    
    const errorResponse: ApiErrorResponse = {
        error: errorMessage,
        ...additionalErrorData
    };
    
    return NextResponse.json(
        errorResponse,
        { status: statusCode, headers: corsHeaders }
    );
}

/**
 * Specific error handler for get-dupe-response API that includes additional metadata
 */
export function handleGetDupeResponseError(
    error: unknown,
    additionalData?: { accessible_kb_count?: number; total_kb_count?: number }
): NextResponse {
    return handleApiError(error, 'get-dupe-response', additionalData);
} 