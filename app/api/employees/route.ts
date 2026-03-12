import { NextRequest, NextResponse } from 'next/server'

const SUPABASE_URL = 'https://hkqdymdvkfxhchvkslyo.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrcWR5bWR2a2Z4aGNodmtzbHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyNjE0NTksImV4cCI6MjA4NjgzNzQ1OX0.x4aWsD4f-p1pk_dSeqFt8FK427fshnWsI3S48va7lY0'

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization') || ''
  const token = authHeader.replace('Bearer ', '') || SUPABASE_ANON_KEY

  // Supabase REST API を直接呼ぶ（createClient 不使用）
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/employees?select=*&order=id.asc`,
    {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  )

  if (!res.ok) {
    const errText = await res.text()
    console.error('employees REST API error:', res.status, errText)
    return NextResponse.json({ error: errText }, { status: res.status })
  }

  const data = await res.json()
  return NextResponse.json(data || [])
}
