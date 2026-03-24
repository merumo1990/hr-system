import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  try {
    const { auth_user_id } = await request.json()
    if (!auth_user_id) {
      return NextResponse.json({ error: 'auth_user_id is required' }, { status: 400 })
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!serviceRoleKey) {
      return NextResponse.json({ error: 'Service role key not configured' }, { status: 500 })
    }

    const adminClient = createClient(
      'https://hkqdymdvkfxhchvkslyo.supabase.co',
      serviceRoleKey,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )

    const { error } = await adminClient.auth.admin.deleteUser(auth_user_id)
    if (error) {
      console.error('Auth user delete error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('Delete auth user error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
