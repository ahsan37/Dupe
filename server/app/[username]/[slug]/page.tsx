import { notFound } from 'next/navigation';
import { createSupabaseAdminClient } from '@/lib/clients/supabase';
import { verifyPassword } from '@/lib/utils/sharing';
import PublicChatUI from './PublicChatUI';

// Force dynamic rendering - never cache this page
export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ username: string; slug: string }>;
  searchParams: Promise<{ p?: string }>; // password parameter
}

// Password form component
function PasswordForm({ 
  username, 
  slug, 
  error 
}: { 
  username: string; 
  slug: string; 
  error?: string; 
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            Protected Share Link
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            This content is password protected
          </p>
        </div>
        <form action={`/${username}/${slug}`} method="get" className="mt-8 space-y-6">
          <div>
            <label htmlFor="password" className="sr-only">
              Password
            </label>
            <input
              id="password"
              name="p"
              type="password"
              required
              className="appearance-none rounded-md relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
              placeholder="Enter password"
            />
          </div>
          {error && (
            <div className="text-red-500 text-sm text-center">{error}</div>
          )}
          <div>
            <button
              type="submit"
              className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Enter
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default async function PublicChat({ params, searchParams }: Props) {
  // Await the promises for params and searchParams
  const { username, slug } = await params;
  const { p: password } = await searchParams;
  
  const supabase = createSupabaseAdminClient();

  // 1️⃣ First get the share link by slug
  const { data: shareLinksData, error: shareLinksError } = await supabase
    .from('share_links')
    .select('id, password_hash, access_count, share_group_id')
    .eq('slug', slug)
    .is('revoked_at', null);

  if (shareLinksError) {
    console.error('Error fetching share link:', shareLinksError);
    return notFound();
  }

  if (!shareLinksData || shareLinksData.length === 0) {
    return notFound();
  }

  // 2️⃣ Get the share group for this link
  const shareGroupIds = shareLinksData.map(link => link.share_group_id);
  const { data: shareGroupsData, error: shareGroupsError } = await supabase
    .from('share_groups')
    .select('id, dupe_id, label, is_active, expires_at')
    .in('id', shareGroupIds)
    .eq('is_active', true);

  if (shareGroupsError) {
    console.error('Error fetching share groups:', shareGroupsError);
    return notFound();
  }

  if (!shareGroupsData || shareGroupsData.length === 0) {
    return notFound();
  }

  // 3️⃣ Get the dupes for these share groups
  const dupeIds = shareGroupsData.map(sg => sg.dupe_id);
  const { data: dupesData, error: dupesError } = await supabase
    .from('dupes')
    .select('id, display_name, avatar_url')
    .in('id', dupeIds);

  if (dupesError) {
    console.error('Error fetching dupes:', dupesError);
    return notFound();
  }

  if (!dupesData || dupesData.length === 0) {
    return notFound();
  }

  // 4️⃣ Find matching combinations by username
  let matchingLinkData = null;
  let matchingShareGroup = null;
  let matchingDupe = null;

  for (const link of shareLinksData) {
    const shareGroup = shareGroupsData.find(sg => sg.id === link.share_group_id);
    if (!shareGroup) continue;

    const dupe = dupesData.find(d => d.id === shareGroup.dupe_id);
    if (!dupe) continue;

    const displayName = dupe.display_name || '';
    const firstWord = displayName.toLowerCase().split(' ')[0];
    
    if (firstWord === username.toLowerCase()) {
      matchingLinkData = link;
      matchingShareGroup = shareGroup;
      matchingDupe = dupe;
      break;
    }
  }

  if (!matchingLinkData || !matchingShareGroup || !matchingDupe) {
    return notFound();
  }

  // Check if the share group has expired
  if (matchingShareGroup.expires_at) {
    const expiry = new Date(matchingShareGroup.expires_at);
    if (expiry < new Date()) {
      return notFound();
    }
  }

  // 5️⃣ Password gate
  if (matchingLinkData.password_hash) {
    if (!password) {
      return <PasswordForm username={username} slug={slug} />;
    }
    
    const isPasswordValid = await verifyPassword(password, matchingLinkData.password_hash);
    if (!isPasswordValid) {
      return (
        <PasswordForm 
          username={username} 
          slug={slug} 
          error="Invalid password. Please try again." 
        />
      );
    }
  }

  // 6️⃣ Get knowledge base IDs from share_group_kbs
  const { data: kbData, error: kbError } = await supabase
    .from('share_group_kbs')
    .select(`
      knowledge_base_id,
      knowledge_bases!inner (
        id,
        name,
        dupe_id
      )
    `)
    .eq('share_group_id', matchingShareGroup.id);

  if (kbError) {
    console.error('Error fetching knowledge bases:', kbError);
    return notFound();
  }

  if (!kbData || kbData.length === 0) {
    return notFound();
  }

  // Extract knowledge base IDs and details
  const knowledgeBases = kbData.map(item => {
    const kb = item.knowledge_bases as unknown as { name: string; dupe_id: string }; // Type assertion for nested data
    return {
      id: item.knowledge_base_id,
      name: kb.name,
      dupe_id: kb.dupe_id
    };
  });

  // 7️⃣ Increment access metrics (non-blocking)
  // Using void to explicitly ignore the promise
  void supabase
    .from('share_links')
    .update({
      access_count: (matchingLinkData.access_count || 0) + 1,
      last_accessed_at: new Date().toISOString()
    })
    .eq('id', matchingLinkData.id);

  // 8️⃣ Render the chat interface
  return (
    <PublicChatUI
      knowledgeBases={knowledgeBases}
      dupeInfo={{
        id: matchingShareGroup.dupe_id,
        display_name: matchingDupe.display_name,
        avatar_url: matchingDupe.avatar_url
      }}
      username={username}
      slug={slug}
    />
  );
}
