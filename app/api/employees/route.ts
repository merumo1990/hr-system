import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://hkqdymdvkfxhchvkslyo.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrcWR5bWR2a2Z4aGNodmtzbHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyNjE0NTksImV4cCI6MjA4NjgzNzQ1OX0.x4aWsD4f-p1pk_dSeqFt8FK427fshnWsI3S48va7lY0'

export async function GET(req: NextRequest) {
  // Authorization ヘッダーからトークンを受け取り認証済みクライアントを作成
  const authHeader = req.headers.get('authorization') || ''
  const token = authHeader.replace('Bearer ', '')

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  })

  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .order('id', { ascending: true })

  if (error) {
    console.error('employees API error:', JSON.stringify(error))
    return NextResponse.json({ error: error.message, details: error }, { status: 500 })
  }

  return NextResponse.json(data || [])
}
