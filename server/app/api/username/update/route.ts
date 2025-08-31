import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseClient } from '../../../../lib/clients/supabase'
import { corsHeaders, handleOptionsRequest } from '../../../../lib/api/cors'

export async function OPTIONS() {
  return handleOptionsRequest()
}

export async function POST(request: NextRequest) {
  try {
    const { username } = await request.json()
    
    if (!username) {
      return NextResponse.json(
        { error: 'Username is required' },
        { status: 400, headers: corsHeaders }
      )
    }

    // Basic validation
    if (username.length < 3 || username.length > 20) {
      return NextResponse.json(
        { error: 'Username must be 3-20 characters' },
        { status: 400, headers: corsHeaders }
      )
    }

    if (!/^[a-z0-9_-]+$/.test(username)) {
      return NextResponse.json(
        { error: 'Username can only contain letters, numbers, hyphens and underscores' },
        { status: 400, headers: corsHeaders }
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

    // Get user's dupe
    const { data: dupe, error: dupeError } = await supabase
      .from('dupes')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (dupeError || !dupe) {
      console.error('Error finding user dupe:', dupeError)
      return NextResponse.json(
        { error: 'Dupe not found' },
        { status: 404, headers: corsHeaders }
      )
    }

    // Update username using the database function
    const { data: updatedDupe, error: updateError } = await supabase
      .rpc('update_dupe', { 
        p_dupe_id: dupe.id, 
        p_username: username 
      })

    if (updateError) {
      console.error('Error updating username:', updateError)
      
      // Handle specific error cases
      if (updateError.message?.includes('username_already_taken')) {
        return NextResponse.json(
          { error: 'Username is already taken' },
          { status: 409, headers: corsHeaders }
        )
      }
      
      return NextResponse.json(
        { error: 'Failed to update username' },
        { status: 500, headers: corsHeaders }
      )
    }

    return NextResponse.json({
      success: true,
      data: updatedDupe
    }, { headers: corsHeaders })

  } catch (error) {
    console.error('Error in username update:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500, headers: corsHeaders }
    )
  }
}
