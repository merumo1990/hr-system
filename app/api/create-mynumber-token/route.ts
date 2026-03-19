import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://hkqdymdvkfxhchvkslyo.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

const supabase = createClient(SUPABASE_URL, SERVICE_KEY)

export async function POST(request: NextRequest) {
  try {
    const { employee_id, family_member_id } = await request.json()

    const token = crypto.randomBytes(32).toString('hex')
    const expires_at = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

    if (family_member_id) {
      // 家族分：family_member_id単位で既存トークンを削除して新規作成
      await supabase
        .from('my_number_submit_tokens')
        .delete()
        .eq('employee_id', employee_id)
        .eq('family_member_id', family_member_id)

      const { error } = await supabase
        .from('my_number_submit_tokens')
        .insert({ token, employee_id, family_member_id, expires_at })
      if (error) throw error
    } else {
      // 本人分：employee_id単位で既存トークンを削除して新規作成
      await supabase
        .from('my_number_submit_tokens')
        .delete()
        .eq('employee_id', employee_id)
        .is('family_member_id', null)

      const { error } = await supabase
        .from('my_number_submit_tokens')
        .insert({ token, employee_id, family_member_id: null, expires_at })
      if (error) throw error
    }

    return NextResponse.json({ token })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'トークン生成に失敗しました' }, { status: 500 })
  }
}