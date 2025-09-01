import { NextRequest, NextResponse } from 'next/server';
import { SupabaseClient } from '@supabase/supabase-js';
import { authenticateUserAndGetClient, extractAuthToken } from '@/lib/utils/auth';
import { fetchKnowledgeBaseDetails } from '@/lib/data/supabase';
import { createKnowledgeItemWithStatus, updateKnowledgeItemStatus, updateKnowledgeItemSuccess } from '@/lib/data/ingestion';
import { pineconeService } from '@/lib/services/vectorstore/pinecone-service';
import { handleApiError } from '@/lib/utils/api-error-handling';
import { corsHeaders, handleOptionsRequest } from '@/lib/api/cors';

interface PineconeFileIngestionResult {
    kb_id: string;
    success: boolean;
    knowledge_item_id: string;
    processing_status: 'pending' | 'processing' | 'completed' | 'failed';
    error?: string;
}

export async function OPTIONS() {
    return handleOptionsRequest();
}

/**
 * POST /api/pinecone/ingest-file
 * multipart/form-data:
 *   - file: File
 *   - kb_ids: string (JSON array of KB IDs)
 *   - title?: string (optional override)
 */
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

        const contentType = req.headers.get('content-type') || '';
        if (!contentType.includes('multipart/form-data')) {
            return NextResponse.json(
                { error: 'Content-Type must be multipart/form-data' },
                { status: 415, headers: corsHeaders }
            );
        }

        const formData = await req.formData();
        const file = formData.get('file') as File | null;
        const kbIdsString = (formData.get('kb_ids') as string | null) || '';
        const providedTitle = (formData.get('title') as string | null) || undefined;

        if (!file) {
            return NextResponse.json(
                { error: 'File is required' },
                { status: 400, headers: corsHeaders }
            );
        }

        let kb_ids: string[] = [];
        try {
            kb_ids = JSON.parse(kbIdsString);
            if (!Array.isArray(kb_ids) || kb_ids.length === 0 || kb_ids.some(id => typeof id !== 'string' || id.trim() === '')) {
                throw new Error('kb_ids must be a non-empty array of strings');
            }
        } catch {
            return NextResponse.json(
                { error: 'Invalid kb_ids. Provide a JSON array of non-empty strings.' },
                { status: 400, headers: corsHeaders }
            );
        }

        // Extract text content from supported file types
        const mimeType = (file as File).type;
        const fileName = (file as File).name;

        const baseTitle = providedTitle || (fileName ? (fileName.replace(/\.[^.]+$/, '')) : 'Untitled Text');

        let textContent = '';
        
        // Handle different file types
        if (mimeType && (mimeType.startsWith('text/') || mimeType === 'text/markdown')) {
            // Plain text and markdown files
            textContent = await file.text();
        } else if (fileName && (/\.md$/i.test(fileName) || /\.txt$/i.test(fileName))) {
            // Fallback for local files without proper MIME type
            textContent = await file.text();
        } else if (mimeType === 'application/pdf' || /\.pdf$/i.test(fileName)) {
            // PDF files
            textContent = await extractTextFromPDF(file);
        } else if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || 
                   /\.docx$/i.test(fileName)) {
            // DOCX files
            textContent = await extractTextFromDOCX(file);
        } else if (mimeType === 'application/msword' || /\.doc$/i.test(fileName)) {
            // DOC files
            textContent = await extractTextFromDOC(file);
        } else {
            return NextResponse.json(
                { error: 'Unsupported file type. Supported formats: PDF, DOCX, DOC, TXT, MD' },
                { status: 415, headers: corsHeaders }
            );
        }

        if (!textContent || textContent.trim().length === 0) {
            return NextResponse.json(
                { error: 'File contains no text to ingest' },
                { status: 400, headers: corsHeaders }
            );
        }

        console.log(`Database-first Pinecone file ingestion starting for ${kb_ids.length} knowledge bases (file: ${fileName || 'unnamed'})`);

        const results: PineconeFileIngestionResult[] = [];
        for (const kb_id of kb_ids) {
            const result = await saveFileTextToDatabaseFirst(kb_id, textContent, baseTitle, supabaseClient);
            results.push(result);
        }

        const successCount = results.filter(r => r.success).length;
        console.log(`Saved ${successCount}/${kb_ids.length} items to database from file, starting background processing...`);

        return NextResponse.json({
            success: true,
            message: `Saved ${successCount} items successfully. Processing in background...`,
            results,
            processing_note: 'Items are being processed in the background. Check status in a few moments.'
        }, { status: 200, headers: corsHeaders });

    } catch (error: unknown) {
        return handleApiError(error, 'pinecone-ingest-file');
    }
}

async function saveFileTextToDatabaseFirst(
    kb_id: string,
    text: string,
    title: string | undefined,
    supabaseClient: SupabaseClient
): Promise<PineconeFileIngestionResult> {
    try {
        const displayTitle = title || 'Untitled Text';
        console.log(`Saving file text to database first: KB ${kb_id}: "${displayTitle}"`);

        // Validate access and get KB details (throws on access issues)
        await fetchKnowledgeBaseDetails(kb_id, supabaseClient);

        // Create item in pending status
        const knowledgeItem = await createKnowledgeItemWithStatus(kb_id, text, title, supabaseClient);

        console.log(`Saved to database: KB ${kb_id}, Item ID: ${knowledgeItem.id}`);

        processInBackground(knowledgeItem.id, kb_id, text, title, supabaseClient)
            .catch(error => {
                console.error(`Background processing failed for item ${knowledgeItem.id}:`, error);
            });

        return {
            kb_id,
            success: true,
            knowledge_item_id: knowledgeItem.id,
            processing_status: 'pending'
        };

    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`❌ Database save failed for KB ${kb_id}:`, errorMessage);
        return {
            kb_id,
            success: false,
            knowledge_item_id: '',
            processing_status: 'failed',
            error: errorMessage
        };
    }
}

async function processInBackground(
    itemId: string,
    kb_id: string,
    text: string,
    title: string | undefined,
    supabaseClient: SupabaseClient
): Promise<void> {
    try {
        console.log(`Starting background processing for item ${itemId} (file ingestion)`);

        // Update status to 'processing'
        await updateKnowledgeItemStatus(itemId, 'processing', supabaseClient);

        // Fetch dupeId for the knowledge base
        const kbDetails = await fetchKnowledgeBaseDetails(kb_id, supabaseClient);
        const dupeId = kbDetails.dupe_id;

        console.log(`🔧 Using shared indexes with namespace for KB: ${kb_id}`);

        // Process with Pinecone
        const ingestionResult = await pineconeService.ingestText(
            dupeId,
            kb_id,
            text,
            {
                title: title,
                fileType: 'text/plain'
            }
        );

        if (ingestionResult.success) {
            await updateKnowledgeItemSuccess(
                itemId,
                ingestionResult.data?.vectorIds || [],
                {
                    chunksCount: ingestionResult.data?.chunksProcessed || 0,
                    tokensUsed: ingestionResult.data?.tokensUsed || 0
                },
                supabaseClient
            );
            console.log(`Background processing completed for item ${itemId}: ${ingestionResult.data?.chunksProcessed} chunks, ${ingestionResult.data?.tokensUsed} tokens`);
        } else {
            throw new Error(ingestionResult.error || 'Pinecone ingestion failed');
        }

    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        await updateKnowledgeItemStatus(
            itemId,
            'failed',
            supabaseClient,
            errorMessage
        );
        console.error(`Background processing failed for item ${itemId}:`, errorMessage);
    }
}

/**
 * Extract text from PDF file
 */
async function extractTextFromPDF(file: File): Promise<string> {
    try {
        // For now, return a placeholder - you'll need to install pdf-parse or similar
        // npm install pdf-parse
        // import pdf from 'pdf-parse';
        
        const arrayBuffer = await file.arrayBuffer();
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const buffer = Buffer.from(arrayBuffer);
        
        // TODO: Implement PDF parsing
        // const data = await pdf(buffer);
        // return data.text;
        
        throw new Error('PDF parsing not yet implemented. Install pdf-parse package and uncomment the code.');
    } catch (error) {
        throw new Error(`Failed to extract text from PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

/**
 * Extract text from DOCX file
 */
async function extractTextFromDOCX(file: File): Promise<string> {
    try {
        // For now, return a placeholder - you'll need to install mammoth or similar
        // npm install mammoth
        // import mammoth from 'mammoth';
        
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const arrayBuffer = await file.arrayBuffer();
        
        // TODO: Implement DOCX parsing
        // const result = await mammoth.extractRawText({ arrayBuffer });
        // return result.value;
        
        throw new Error('DOCX parsing not yet implemented. Install mammoth package and uncomment the code.');
    } catch (error) {
        throw new Error(`Failed to extract text from DOCX: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

/**
 * Extract text from DOC file
 */
async function extractTextFromDOC(file: File): Promise<string> {
    try {
        // For now, return a placeholder - you'll need to install a DOC parser
        // npm install textract or similar
        // import textract from 'textract';
        
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const arrayBuffer = await file.arrayBuffer();
        
        // TODO: Implement DOC parsing
        // const result = await textract.fromBufferWithMime('application/msword', Buffer.from(arrayBuffer));
        // return text;
        
        throw new Error('DOC parsing not yet implemented. Install textract package and uncomment the code.');
    } catch (error) {
        throw new Error(`Failed to extract text from DOC: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}