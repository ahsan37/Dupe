import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { verifyPassword } from '@/lib/utils/sharing';
import crypto from 'crypto';


const SESSION_COOKIE_NAME = 'dupe_share_session';
const SESSION_TTL_SECONDS = 60 * 30; // 30 minutes
const SESSION_SECRET = process.env.PUBLIC_SHARE_SESSION_SECRET || process.env.SESSION_SECRET || 'dev-insecure-secret';

function toBase64Url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function signSession(payload: { lid: string; exp: number }): string {
  const body = toBase64Url(JSON.stringify(payload));
  const sig = toBase64Url(crypto.createHmac('sha256', SESSION_SECRET).update(body).digest());
  return `${body}.${sig}`;
}

function verifySession(token: string): { valid: boolean; payload?: { lid: string; exp: number } } {
  const [body, sig] = token.split('.')
  if (!body || !sig) return { valid: false };
  const expected = toBase64Url(crypto.createHmac('sha256', SESSION_SECRET).update(body).digest());
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return { valid: false };
  try {
    const payload = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
    if (!payload || typeof payload.exp !== 'number' || Date.now() / 1000 > payload.exp) return { valid: false };
    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
}

function buildCorsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Credentials': 'true'
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse('ok', { headers: buildCorsHeaders(req) });
}

/**
 * POST /api/public-share-resolve
 * Resolve a public share link to dupe + knowledge bases with optional password gating.
 * Body: { username: string; slug: string; password?: string }
 */
export async function POST(req: NextRequest) {
  const cors = buildCorsHeaders(req);
  try {
    const body = await req.json().catch(() => ({}));
    const { username, slug, password } = body as { username?: string; slug?: string; password?: string };

    if (!username || !slug) {
      return NextResponse.json(
        { error: 'Username and slug are required' },
        { status: 400, headers: cors }
      );
    }

    const supabase = createSupabaseAdminClient();

    // 1) Fetch share link(s) by slug
    const { data: shareLinksData, error: shareLinksError } = await supabase
      .from('share_links')
      .select('id, password_hash, access_count, share_group_id')
      .eq('slug', slug)
      .is('revoked_at', null);

    if (shareLinksError || !shareLinksData || shareLinksData.length === 0) {
      return NextResponse.json(
        { error: 'Share link not found or revoked' },
        { status: 404, headers: cors }
      );
    }

    // 2) Active share groups for those links
    const shareGroupIds = shareLinksData.map((l) => l.share_group_id);
    const { data: shareGroupsData, error: shareGroupsError } = await supabase
      .from('share_groups')
      .select('id, dupe_id, label, is_active, expires_at')
      .in('id', shareGroupIds)
      .eq('is_active', true);

    if (shareGroupsError || !shareGroupsData || shareGroupsData.length === 0) {
      return NextResponse.json(
        { error: 'Share link not found or inactive' },
        { status: 404, headers: cors }
      );
    }

    // 3) Fetch dupes for those share groups
    const dupeIds = shareGroupsData.map((sg) => sg.dupe_id);
    const { data: dupesData, error: dupesError } = await supabase
      .from('dupes')
      .select('id, display_name, avatar_url')
      .in('id', dupeIds);

    if (dupesError || !dupesData || dupesData.length === 0) {
      return NextResponse.json(
        { error: 'Associated Dupe not found' },
        { status: 404, headers: cors }
      );
    }

    // 4) Match by username = first word of display_name (case-insensitive)
    let matchingLink: any = null;
    let matchingShareGroup: any = null;
    let matchingDupe: any = null;

    for (const link of shareLinksData) {
      const sg = shareGroupsData.find((g) => g.id === link.share_group_id);
      if (!sg) continue;
      const dupe = dupesData.find((d) => d.id === sg.dupe_id);
      if (!dupe) continue;
      const firstWord = (dupe.display_name || '').toLowerCase().split(' ')[0];
      if (firstWord === username.toLowerCase()) {
        matchingLink = link;
        matchingShareGroup = sg;
        matchingDupe = dupe;
        break;
      }
    }

    if (!matchingLink || !matchingShareGroup || !matchingDupe) {
      return NextResponse.json(
        { error: 'Share link not found for username' },
        { status: 404, headers: cors }
      );
    }

    // 5) Check expiration
    if (matchingShareGroup.expires_at) {
      const expiry = new Date(matchingShareGroup.expires_at);
      if (expiry < new Date()) {
        return NextResponse.json(
          { error: 'Share link expired' },
          { status: 410, headers: cors }
        );
      }
    }

    // 6) Password gate
    if (matchingLink.password_hash) {
      // Check if a valid cookie already exists
      const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
      let cookieValid = false;
      if (cookieToken) {
        const verified = verifySession(cookieToken);
        cookieValid = verified.valid && verified.payload?.lid === matchingLink.id;
      }
      if (!cookieValid) {
        if (!password) {
          return NextResponse.json(
            { 
              requires_password: true, 
              error: 'Password required',
              dupeInfo: {
                display_name: matchingDupe.display_name as string,
                avatar_url: (matchingDupe.avatar_url as string) || null,
              }
            },
            { status: 401, headers: cors }
          );
        }
        const valid = await verifyPassword(password, matchingLink.password_hash);
        if (!valid) {
          return NextResponse.json(
            { 
              requires_password: true, 
              error: 'Invalid password',
              dupeInfo: {
                display_name: matchingDupe.display_name as string,
                avatar_url: (matchingDupe.avatar_url as string) || null,
              }
            },
            { status: 401, headers: cors }
          );
        }
      }
    }

    // 7) Fetch KBs under this share group
    const { data: kbData, error: kbError } = await supabase
      .from('share_group_kbs')
      .select(
        `
        knowledge_base_id,
        knowledge_bases!inner (
          id,
          name,
          dupe_id
        )
      `
      )
      .eq('share_group_id', matchingShareGroup.id);

    if (kbError) {
      return NextResponse.json(
        { error: 'Failed to fetch knowledge bases' },
        { status: 500, headers: cors }
      );
    }

    if (!kbData || kbData.length === 0) {
      return NextResponse.json(
        { error: 'No knowledge bases found for share group' },
        { status: 404, headers: cors }
      );
    }

    const knowledgeBases = kbData.map((item: any) => {
      const kb = item.knowledge_bases as { id: string; name: string; dupe_id: string };
      return {
        id: item.knowledge_base_id as string,
        name: kb.name,
        dupe_id: kb.dupe_id,
      };
    });

    // 8) Increment access metrics (non-blocking)
    void supabase
      .from('share_links')
      .update({
        access_count: (matchingLink.access_count || 0) + 1,
        last_accessed_at: new Date().toISOString(),
      })
      .eq('id', matchingLink.id);

    // 9) Issue short-lived session cookie if link is password protected
    const response = NextResponse.json(
      {
        success: true,
        dupeInfo: {
          id: matchingShareGroup.dupe_id as string,
          display_name: matchingDupe.display_name as string,
          avatar_url: (matchingDupe.avatar_url as string) || null,
        },
        knowledgeBases,
      },
      { status: 200, headers: cors }
    );

    if (matchingLink.password_hash) {
      const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
      const token = signSession({ lid: matchingLink.id as string, exp });
      response.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        maxAge: SESSION_TTL_SECONDS,
        path: '/',
      });
    }

    return response;
  } catch (error: unknown) {
    console.error('[public-share-resolve] error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error occurred' },
      { status: 500, headers: cors }
    );
  }
}


