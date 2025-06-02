import { NextRequest, NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { fetchKnowledgeBaseDetails, updateKnowledgeBaseWithGraphlitId, createKnowledgeItem } from '@/lib/services/supabase';
import { ensureCollection, ingestFileToGraphlit } from '@/lib/services/graphlit';
import { uploadFileToStorage } from '@/lib/services/storage';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';
import { ProcessKbResult } from '@/lib/types/api';

// Video-specific validation
interface ValidatedVideoData {
    file: File;
    kb_ids: string[];
    sanitizedFileName: string;
    generateTranscript?: boolean;
}

export async function OPTIONS() {
    return handleOptionsRequest();
}

export async function POST(req: NextRequest) {
    try {
        const authToken = extractAuthToken(req);
        if (!authToken) {
            return NextResponse.json(
                { error: 'Authorization header required' },
                { status: 401, headers: corsHeaders }
            );
        }

        const { supabaseClient } = await authenticateUserAndGetClient(authToken);
        const { file, kb_ids, sanitizedFileName } = await extractAndValidateVideoData(req);

        // Validate it's a video file
        if (!file.type.startsWith('video/')) {
            return NextResponse.json(
                { error: 'File must be a video' },
                { status: 400, headers: corsHeaders }
            );
        }

        const results: ProcessKbResult[] = [];
        for (const kb_id of kb_ids) {
            const result = await processVideoForKnowledgeBase(
                kb_id, 
                file, 
                sanitizedFileName, 
                supabaseClient
            );
            results.push(result);
        }

        return NextResponse.json({ results }, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        console.error('Error in ingest-video:', error);
        
        let errorMessage = 'An unexpected server error occurred.';
        let statusCode = 500;
        
        if (error instanceof Error) {
            errorMessage = error.message;
            if (error.message.includes('not authenticated')) {
                statusCode = 401;
            }
        }
        
        return NextResponse.json(
            { error: errorMessage }, 
            { status: statusCode, headers: corsHeaders }
        );
    }
}

async function extractAndValidateVideoData(req: NextRequest): Promise<ValidatedVideoData> {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const kbIdsString = formData.get('kb_ids') as string | null;
    const generateTranscript = formData.get('generate_transcript') === 'true';

    if (!file) {
        throw new Error('Video file not provided');
    }

    if (!kbIdsString) {
        throw new Error('kb_ids not provided');
    }

    let kb_ids: string[];
    try {
        kb_ids = JSON.parse(kbIdsString);
        if (!Array.isArray(kb_ids) || kb_ids.some(id => typeof id !== 'string' || id.trim() === '')) {
            throw new Error('kb_ids must be a non-empty array of strings.');
        }
    } catch {
        throw new Error('Invalid kb_ids format. Must be a JSON array of non-empty strings.');
    }
    
    const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    return { file, kb_ids, sanitizedFileName, generateTranscript };
}

async function processVideoForKnowledgeBase(
    kb_id: string,
    file: File,
    sanitizedFileName: string,
    supabaseClient: SupabaseClient
): Promise<ProcessKbResult> {
    try {
        console.log(`Processing video for KB: ${kb_id}, File: ${file.name}`);
        
        // 1. Fetch KB details
        const kbData = await fetchKnowledgeBaseDetails(kb_id, supabaseClient);
        
        // 2. Ensure Graphlit collection exists
        const finalGraphlitCollectionId = await ensureCollection(
            `kb_${kb_id}`,
            kbData.graphlit_collection_id || undefined
        );

        // 3. Update KB with collection ID if it changed
        if (finalGraphlitCollectionId !== kbData.graphlit_collection_id) {
            await updateKnowledgeBaseWithGraphlitId(kb_id, finalGraphlitCollectionId, supabaseClient);
        }

        // 4. Upload video to storage (in video-specific folder)
        const storageFilePath = await uploadFileToStorage(
            kb_id, 
            sanitizedFileName, 
            file, 
            supabaseClient, 
            'kb_videos'
        );
        
        // 5. Ingest video directly to Graphlit
        const graphlitContentId = await ingestFileToGraphlit(
            file,
            sanitizedFileName,
            finalGraphlitCollectionId
        );

        // 6. Create knowledge item in database
        await createKnowledgeItem(
            kb_id,
            `graphlit:${graphlitContentId}`,
            file.name,
            sanitizedFileName,
            file.type,
            file.size,
            storageFilePath,
            graphlitContentId,
            supabaseClient,
            'video_upload'
        );

        console.log(`Successfully completed video processing for KB: ${kb_id}`);
        return {
            kb_id,
            success: true,
            graphlit_content_id: graphlitContentId,
            knowledge_item_uri: `graphlit:${graphlitContentId}`,
            storage_path: storageFilePath
        };
    } catch (error: unknown) {
        let errorMessage = 'An unexpected error occurred while processing this video.';
        if (error instanceof Error) {
            errorMessage = error.message;
        }
        console.error(`Video processing error for KB ${kb_id}:`, errorMessage);
        return { kb_id, success: false, error: `Error processing KB ${kb_id}: ${errorMessage}` };
    }
} 