import { NextRequest, NextResponse } from 'next/server'

const SUPABASE_URL = 'https://hkqdymdvkfxhchvkslyo.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrcWR5bWR2a2Z4aGNodmtzbHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyNjE0NTksImV4cCI6MjA4NjgzNzQ1OX0.x4aWsD4f-p1pk_dSeqFt8FK427fshnWsI3S48va7lY0'

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
}

// GET: 書類情報取得（認証不要）
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  // まず新カラム含むSELECTを試みる。カラム未追加時は基本SELECTにフォールバック
  let res = await fetch(
    `${SUPABASE_URL}/rest/v1/documents?id=eq.${id}&select=id,title,content,status,employee_name,employee_id,agreed_at,requested_at`,
    { headers }
  )
  if (!res.ok) {
    res = await fetch(
      `${SUPABASE_URL}/rest/v1/documents?id=eq.${id}&select=id,title,content,status,employee_name,employee_id`,
      { headers }
    )
  }
  const data = await res.json()
  if (!data?.[0]) return NextResponse.json({ error: '書類が見つかりません' }, { status: 404 })
  return NextResponse.json(data[0])
}

// POST: 合意する（認証不要）
export async function POST(req: NextRequest) {
  const { id } = await req.json()
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 })

  const today = new Date().toISOString().split('T')[0]
  const agreedAt = new Date().toISOString()

  // ステータス更新（必須）
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/documents?id=eq.${id}`,
    {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ status: '合意済み', updated_date: today }),
    }
  )
  if (!res.ok) {
    const err = await res.text()
    return NextResponse.json({ error: err }, { status: 500 })
  }

  // agreed_at 保存（カラム追加後に有効）
  await fetch(
    `${SUPABASE_URL}/rest/v1/documents?id=eq.${id}`,
    {
      method: 'PATCH',
      headers: { ...headers, Prefer: 'return=minimal' },
      body: JSON.stringify({ agreed_at: agreedAt }),
    }
  ).catch(() => {})

  return NextResponse.json({ success: true, agreedAt })
}
