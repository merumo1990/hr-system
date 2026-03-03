import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const token = formData.get('token') as string
    const my_number = formData.get('my_number') as string
    const identity_doc = formData.get('identity_doc') as File | null
    const number_doc = formData.get('number_doc') as File | null
    const family_id = formData.get('family_id') as string | null

    // トークン検証
    const { data: tokenRow, error: tokenErr } = await supabase
      .from('my_number_submit_tokens')
      .select('*')
      .eq('token', token)
      .single()

    if (tokenErr || !tokenRow) return NextResponse.json({ error: 'URLが無効です' }, { status: 400 })
    if (new Date(tokenRow.expires_at) < new Date()) return NextResponse.json({ error: 'URLの有効期限が切れています' }, { status: 400 })
    if (tokenRow.used_at) return NextResponse.json({ error: 'このURLは既に使用済みです' }, { status: 400 })

    const employee_id = tokenRow.employee_id

    // バリデーション
    if (!my_number || my_number.length !== 12) {
      return NextResponse.json({ error: 'マイナンバーは12桁で入力してください' }, { status: 400 })
    }

    // ファイルアップロード
    const uploadFile = async (file: File, prefix: string): Promise<string> => {
      const buf = await file.arrayBuffer()
      const path = `${prefix}_${Date.now()}`
      const { data, error } = await supabase.storage
        .from('mynumber-documents')
        .upload(path, buf, { contentType: file.type, upsert: true })
      if (error) throw error
      return data.path
    }

    if (family_id) {
      // ===== 家族分の提出 =====
      let identity_doc_url = ''
      let number_doc_url = ''

      if (identity_doc && identity_doc.size > 0) {
        identity_doc_url = await uploadFile(identity_doc, `family_${family_id}/identity`)
      }
      if (number_doc && number_doc.size > 0) {
        number_doc_url = await uploadFile(number_doc, `family_${family_id}/number`)
      }

      const payload: Record<string, any> = {
        my_number,
        my_number_status: 'registered',
        updated_at: new Date().toISOString(),
      }
      if (identity_doc_url) payload.identity_doc_url = identity_doc_url
      if (number_doc_url) payload.number_doc_url = number_doc_url

      const { error } = await supabase
        .from('family_members')
        .update(payload)
        .eq('id', family_id)
        .eq('employee_id', employee_id) // セキュリティ：本人の家族のみ更新可
      if (error) throw error

    } else {
      // ===== 本人の提出 =====
      let identity_doc_url = ''
      let number_doc_url = ''

      if (identity_doc && identity_doc.size > 0) {
        identity_doc_url = await uploadFile(identity_doc, `${employee_id}/identity`)
      }
      if (number_doc && number_doc.size > 0) {
        number_doc_url = await uploadFile(number_doc, `${employee_id}/number`)
      }

      const existing = await supabase.from('my_numbers').select('id').eq('employee_id', employee_id).single()
      const payload: Record<string, any> = {
        employee_id,
        my_number,
        status: 'registered',
        registered_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }
      if (identity_doc_url) payload.identity_doc_url = identity_doc_url
      if (number_doc_url) payload.number_doc_url = number_doc_url

      if (existing.data) {
        await supabase.from('my_numbers').update(payload).eq('employee_id', employee_id)
      } else {
        await supabase.from('my_numbers').insert(payload)
      }

      // 本人分のみトークンを使用済みにする（家族分は同じトークンで複数家族に対応できるよう再利用可能）
      await supabase
        .from('my_number_submit_tokens')
        .update({ used_at: new Date().toISOString() })
        .eq('token', token)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: '提出に失敗しました' }, { status: 500 })
  }
}