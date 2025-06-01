export const corsHeaders = {
    'Access-Control-Allow-Origin': '*', // TODO: MAKE SURE WE ADJUST FOR SPECIFIC ORIGINS IN PRODUCTION
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
  };

// Helper to handle OPTIONS request
export function handleOptionsRequest(req: Request): Response | null {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders });
    }
    return null;
}