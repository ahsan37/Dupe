import { ValidatedFormData } from '@/lib/types/api';

/**
 * Extract and validate form data from request
 * Can be extended for different media types in the future
 */
export async function extractAndValidateFormData(req: Request): Promise<ValidatedFormData> {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const kbIdsString = formData.get('kb_ids') as string | null;

    if (!file) {
        throw new Error('File not provided');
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
    } catch (e: unknown) {
        let errorMessage = 'Invalid kb_ids format. Must be a JSON array of non-empty strings.';
        if (e instanceof Error) {
            errorMessage = e.message;
        }
        throw new Error(errorMessage);
    }
    
    const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    return { file, kb_ids, sanitizedFileName };
} 