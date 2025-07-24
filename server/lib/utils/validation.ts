import { ValidatedTextData } from '@/lib/types';

/**
 * Extract and validate form data from request
 * Can be extended for different media types in the future
 */
// export async function extractAndValidateFormData(req: Request): Promise<ValidatedFormData> {
//     const formData = await req.formData();
//     const file = formData.get('file') as File | null;
//     const kbIdsString = formData.get('kb_ids') as string | null;

//     if (!file) {
//         throw new Error('File not provided');
//     }

//     if (!kbIdsString) {
//         throw new Error('kb_ids not provided');
//     }

//     let kb_ids: string[];
//     try {
//         kb_ids = JSON.parse(kbIdsString);
//         if (!Array.isArray(kb_ids) || kb_ids.some(id => typeof id !== 'string' || id.trim() === '')) {
//             throw new Error('kb_ids must be a non-empty array of strings.');
//         }
//     } catch (parseError: unknown) {
//         let errorMessage = 'Invalid kb_ids format. Must be a JSON array of non-empty strings.';
//         if (parseError instanceof Error) {
//             errorMessage = parseError.message;
//         }
//         throw new Error(errorMessage);
//     }
    
//     const sanitizedFileName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
//     return { file, kb_ids, sanitizedFileName };
// }

/**
 * Extract and validate text data from request for text ingestion
 */
export async function extractAndValidateTextData(req: Request): Promise<ValidatedTextData> {
    const contentType = req.headers.get('content-type');
    
    if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Content-Type must be application/json');
    }

    let body;
    try {
        body = await req.json();
    } catch {
        throw new Error('Invalid JSON in request body');
    }

    const { text, kb_ids, title } = body;

    if (typeof text !== 'string' || text.trim() === '') {
        throw new Error('text must be a non-empty string');
    }

    // if (text.length > 100000) { 
    //     throw new Error('text must be 100,000 characters or less');
    // }

    if (!Array.isArray(kb_ids) || kb_ids.length === 0) {
        throw new Error('kb_ids must be a non-empty array');
    }

    if (kb_ids.some(id => typeof id !== 'string' || id.trim() === '')) {
        throw new Error('All kb_ids must be non-empty strings');
    }

    // Validate title if provided
    if (title !== undefined && (typeof title !== 'string' || title.trim() === '')) {
        throw new Error('title must be a non-empty string if provided');
    }

    // if (title && title.length > 500) {
    //     throw new Error('title must be 500 characters or less');
    // }

    return {
        text: text.trim(),
        kb_ids: kb_ids.map(id => id.trim()),
        title: title?.trim()
    };
}

/**
 * Extract and validate data for get-dupe-response API
 */
export async function extractAndValidateGetDupeResponseData(req: Request): Promise<{
    kb_ids: string[];
    question: string;
    ai_model_id?: string;
}> {
    const contentType = req.headers.get('content-type');
    
    if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Content-Type must be application/json');
    }

    let body;
    try {
        body = await req.json();
    } catch {
        throw new Error('Invalid JSON in request body');
    }

    const { kb_ids, question, ai_model_id } = body;

    if (!Array.isArray(kb_ids) || kb_ids.length === 0) {
        throw new Error('kb_ids must be a non-empty array');
    }

    if (kb_ids.some(id => typeof id !== 'string' || id.trim() === '')) {
        throw new Error('All kb_ids must be non-empty strings');
    }

    if (typeof question !== 'string' || question.trim() === '') {
        throw new Error('question must be a non-empty string');
    }

    if (question.length > 10000) {
        throw new Error('question must be 10,000 characters or less');
    }

    // Validate ai_model_id if provided
    if (ai_model_id !== undefined && (typeof ai_model_id !== 'string' || ai_model_id.trim() === '')) {
        throw new Error('ai_model_id must be a non-empty string if provided');
    }

    return {
        kb_ids: kb_ids.map(id => id.trim()),
        question: question.trim(),
        ai_model_id: ai_model_id?.trim()
    };
} 