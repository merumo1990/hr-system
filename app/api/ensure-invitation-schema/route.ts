import { NextRequest, NextResponse } from 'next/server'

const SUPABASE_URL = 'https://hkqdymdvkfxhchvkslyo.supabase.co'

export async function POST(req: NextRequest) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceRoleKey) {
    return NextResponse.json({ success: false, error: 'Service role key not configured' })
  }

  // Supabase pg-meta API でカラム追加を試みる
  try {
    const res = await fetch(`${SUPABASE_URL}/pg-meta/v1/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${serviceRoleKey}`,
        'apikey': serviceRoleKey,
      },
      body: JSON.stringify({
        query: 'ALTER TABLE employee_invitations ADD COLUMN IF NOT EXISTS role_id integer;'
      }),
    })

    if (res.ok) {
      return NextResponse.json({ success: true, method: 'pg-meta' })
    }

    const errorText = await res.text()
    console.warn('pg-meta failed:', res.status, errorText)
  } catch (e: any) {
    console.warn('pg-meta error:', e.message)
  }

  // フォールバック: カラムが存在するか確認（SELECTで試す）
  try {
    const checkRes = await fetch(
      `${SUPABASE_URL}/rest/v1/employee_invitations?select=role_id&limit=1`,
      {
        headers: {
          'Authorization': `Bearer ${serviceRoleKey}`,
          'apikey': serviceRoleKey,
        },
      }
    )
    if (checkRes.ok) {
      return NextResponse.json({ success: true, method: 'column-exists' })
    }
    // カラムが存在しない場合
    return NextResponse.json({ success: false, needsSql: true })
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e.message })
  }
}
