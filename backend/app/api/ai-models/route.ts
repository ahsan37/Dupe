import { NextRequest, NextResponse } from 'next/server';
import { getAllAIModels } from '@/lib/constants/ai-models';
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
export async function GET(req: NextRequest) {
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
        console.error('Error in ai-models:', error);
        
        let errorMessage = 'An unexpected server error occurred.';
        if (error instanceof Error) {
            errorMessage = error.message;
        }
        
        return NextResponse.json(
            { success: false, error: errorMessage }, 
            { status: 500, headers: corsHeaders }
        );
    }
} 