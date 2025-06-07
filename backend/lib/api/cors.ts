import { NextResponse } from 'next/server';

export const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
};

export function handleOptionsRequest() {
    return new NextResponse('ok', { headers: corsHeaders });
} 