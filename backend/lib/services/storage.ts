import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Upload file to Supabase Storage
 */
export async function uploadFileToStorage(
    kb_id: string,
    sanitizedFileName: string,
    file: File,
    supabaseClient: SupabaseClient,
    subfolder = 'kb_files'
): Promise<string> {
    const storageFilePath = `${subfolder}/${kb_id}/${sanitizedFileName}`;
    const fileBuffer = await file.arrayBuffer();
    
    const { error: uploadError } = await supabaseClient.storage
        .from(process.env.FILE_UPLOAD_BUCKET_NAME!)
        .upload(storageFilePath, fileBuffer, {
            cacheControl: '3600',
            upsert: true,
            contentType: file.type || 'application/octet-stream',
        });

    if (uploadError) {
        console.error(`Storage upload failed for KB ${kb_id}:`, uploadError);
        throw new Error(`Storage upload failed. ${uploadError.message}`);
    }
    
    return storageFilePath;
} 