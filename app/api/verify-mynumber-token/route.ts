import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    const { token } = await request.json()

    const { data, error } = await supabase
      .from('my_number_submit_tokens')
      .select('*, employees(name, last_name, first_name)')
      .eq('token', token)
      .single()

    if (error || !data) return NextResponse.json({ status: 'invalid' })
    if (new Date(data.expires_at) < new Date()) return NextResponse.json({ status: 'expired' })
    if (data.used_at) return NextResponse.json({ status: 'used' })

    const emp = data.employees as any
    const empName = emp?.last_name && emp?.first_name
      ? `${emp.last_name} ${emp.first_name}`
      : emp?.name || ''

    // 家族IDがトークンに紐づいている場合、家族情報を取得
    const familyId = data.family_member_id ?? null

    if (familyId) {
      const { data: family, error: famErr } = await supabase
        .from('family_members')
        .select('last_name, first_name, relationship')
        .eq('id', familyId)
        .single()

      if (famErr || !family) return NextResponse.json({ status: 'invalid' })

      const familyName = `${family.last_name ?? ''} ${family.first_name ?? ''}`.trim()

      return NextResponse.json({
        status: 'valid',
        name: empName,
        is_family: true,
        family_id: familyId,
        family_name: familyName,
        relationship: family.relationship,
      })
    }

    return NextResponse.json({ status: 'valid', name: empName, is_family: false })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ status: 'invalid' })
  }
}