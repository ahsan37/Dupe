import { NextResponse } from 'next/server';
import { getAllAIModels } from '@/lib/constants/ai-models';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { AIModelListResponse } from '@/lib/types';

/**
 * This API returns the list of available AI models
 */

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * /api/ai-models
 * METHOD: GET
 * Returns list of available AI models
 */
export async function GET() {
    try {
        const aiModels = getAllAIModels();
        
        const response: AIModelListResponse = {
            success: true,
            models: aiModels.map(model => ({
                id: model.id,
                name: model.name,
                description: model.description,
                isDefault: model.isDefault
            }))
        };

        return NextResponse.json(response, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        // For this API, we want to maintain the success: false format
        const errorResponse = handleApiError(error, 'ai-models');
        const body = await errorResponse.json();
        return NextResponse.json(
            { success: false, error: body.error },
            { status: errorResponse.status, headers: corsHeaders }
        );
    }
} 