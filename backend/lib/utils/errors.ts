import { NextResponse } from 'next/server';

export class APIError extends Error {
    public statusCode: number;
    public code?: string;

    constructor(message: string, statusCode = 500, code?: string) {
        super(message);
        this.name = 'APIError';
        this.statusCode = statusCode;
        this.code = code;
    }
}

export class AuthenticationError extends APIError {
    constructor(message = 'Authentication required') {
        super(message, 401, 'AUTHENTICATION_ERROR');
    }
}

export class ValidationError extends APIError {
    constructor(message: string) {
        super(message, 400, 'VALIDATION_ERROR');
    }
}

export class NotFoundError extends APIError {
    constructor(message = 'Resource not found') {
        super(message, 404, 'NOT_FOUND');
    }
}

export class StorageError extends APIError {
    constructor(message: string) {
        super(message, 500, 'STORAGE_ERROR');
    }
}

export class GraphlitError extends APIError {
    constructor(message: string) {
        super(message, 500, 'GRAPHLIT_ERROR');
    }
}

export function handleAPIError(error: unknown, corsHeaders: Record<string, string>) {
    console.error('API Error:', error);

    if (error instanceof APIError) {
        return NextResponse.json(
            { 
                error: error.message,
                code: error.code 
            },
            { 
                status: error.statusCode, 
                headers: corsHeaders 
            }
        );
    }

    if (error instanceof Error) {
        return NextResponse.json(
            { error: error.message },
            { status: 500, headers: corsHeaders }
        );
    }

    return NextResponse.json(
        { error: 'An unexpected error occurred' },
        { status: 500, headers: corsHeaders }
    );
} 