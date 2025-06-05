// AI Model related type definitions for API responses

export interface AIModelListResponse {
    success: true;
    models: {
        id: string;
        name: string;
        description: string;
        isDefault: boolean;
    }[];
}

export interface AIModelError {
    success: false;
    error: string;
} 