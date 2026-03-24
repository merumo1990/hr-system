import { NextRequest, NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('email_settings')
      .select('*')
      .eq('id', 1)
      .single()

    if (error) throw error
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({
      from_name: 'IGNIS HR System',
      from_email: 'noreply@ignis-hr.co.jp',
      invite_subject: '【IGNIS HR】従業員招待のご案内',
      invite_body: '下記リンクより従業員情報を入力してください。\n\n{invite_url}\n\nご不明な点はご連絡ください。',
    })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { from_name, from_email, invite_subject, invite_body } = body

    const { error } = await supabase
      .from('email_settings')
      .upsert({
        id: 1,
        from_name,
        from_email,
        invite_subject,
        invite_body,
        updated_at: new Date().toISOString(),
      })

    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('email_settings save error:', error)
    return NextResponse.json({ error: '設定の保存に失敗しました' }, { status: 500 })
  }
}
