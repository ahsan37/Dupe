import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseClient } from '../../../../../lib/clients/supabase'
import { corsHeaders, handleOptionsRequest } from '../../../../../lib/api/cors'

export async function OPTIONS() {
  return handleOptionsRequest()
}

export async function GET(
  request: NextRequest,
  { params }: { params: { username: string } }
) {
  try {
    const username = params.username
    
    if (!username) {
      return NextResponse.json(
        { error: 'Username is required' },
        { status: 400, headers: corsHeaders }
      )
    }

    // Basic validation
    if (username.length < 3 || username.length > 20) {
      return NextResponse.json(
        { available: false, error: 'Username must be 3-20 characters' },
        { status: 200, headers: corsHeaders }
      )
    }

    if (!/^[a-z0-9_-]+$/.test(username)) {
      return NextResponse.json(
        { available: false, error: 'Username can only contain letters, numbers, hyphens and underscores' },
        { status: 200, headers: corsHeaders }
      )
    }

    // Check auth
    const authHeader = request.headers.get('authorization')
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401, headers: corsHeaders }
      )
    }

    const supabase = createSupabaseClient(authHeader)
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401, headers: corsHeaders }
      )
    }

    console.log(`=== Starting username availability check for: "${username}" ===`)
    
    // First, let's see what usernames exist in the database
    const { data: existingUsernames, error: listError } = await supabase
      .from('dupes')
      .select('id, username')
      .not('username', 'is', null)
    
    console.log('Existing non-null usernames in database:', existingUsernames)
    
    // Check if this specific username exists (direct query)
    const { data: directCheck, error: directError } = await supabase
      .from('dupes')
      .select('id, username')
      .eq('username', username)
    
    console.log(`Direct query for username "${username}":`, directCheck)
    
    // Check if username is available using the database function
    console.log(`Calling check_username_availability function with: "${username}"`)
    const { data, error } = await supabase
      .rpc('check_username_availability', { p_username: username })

    if (error) {
      console.error('Error checking username availability:', error)
      return NextResponse.json(
        { error: 'Failed to check username availability' },
        { status: 500, headers: corsHeaders }
      )
    }

    console.log(`Function result:`, { 
      data, 
      type: typeof data, 
      isTrue: data === true,
      isFalse: data === false,
      rawValue: JSON.stringify(data)
    })
    
    const isAvailable = data === true
    console.log(`Final availability decision: ${isAvailable} (true=available, false=taken)`)
    console.log(`=== End username availability check ===`)

    return NextResponse.json({
      available: isAvailable
    }, { headers: corsHeaders })

  } catch (error) {
    console.error('Error in username check:', error)
          return NextResponse.json(
        { error: 'Internal server error' },
        { status: 500, headers: corsHeaders }
      )
  }
}
