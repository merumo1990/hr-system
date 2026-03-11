import { SupabaseClient } from '@supabase/supabase-js'

/**
 * テンプレートコンテンツ内の {{variable}} を従業員・会社情報で置換する
 */
export async function replaceTemplateVariables(
  content: string,
  employeeId: number,
  supabaseClient: SupabaseClient
): Promise<string> {
  const [empRes, companyRes, officeRes, customRes] = await Promise.all([
    supabaseClient.from('employees').select('*').eq('id', employeeId).single(),
    // id=1 に限定せず最初の1件を取得（IDが異なる場合も対応）
    supabaseClient.from('company_info').select('*').order('id').limit(1).maybeSingle(),
    // 本社優先、なければ最初の事業所
    supabaseClient.from('offices').select('*').order('is_headquarters', { ascending: false }).order('id').limit(1).maybeSingle(),
    supabaseClient.from('employee_custom_data').select('field_name, field_value').eq('employee_id', employeeId),
  ])

  const emp = empRes.data
  const company = companyRes.data
  const office = officeRes.data

  const customData: Record<string, string> = {}
  for (const row of (customRes.data || [])) {
    if (row.field_name) {
      customData[row.field_name] = row.field_value || ''
    }
  }

  const today = new Date().toLocaleDateString('ja-JP', {
    year: 'numeric', month: '2-digit', day: '2-digit'
  })

  const companyAddress = company
    ? [company.prefecture, company.city, company.street, company.building].filter(Boolean).join('')
    : ''
  const officeAddress = office
    ? [office.prefecture, office.city, office.street, office.building].filter(Boolean).join('')
    : ''

  const variables: Record<string, string> = {
    // 基本情報
    last_name: emp?.last_name || '',
    first_name: emp?.first_name || '',
    email: emp?.email || '',
    // 雇用情報
    join_date: emp?.join_date
      ? new Date(emp.join_date).toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' })
      : '',
    department: emp?.department || '',
    position: emp?.position || '',
    employment_type: emp?.employment_type || '',
    location: emp?.location || '',
    status: emp?.status || '',
    // 会社情報
    company_name: company?.company_name || '',
    company_phone: company?.phone || '',
    company_postal_code: company?.postal_code || '',
    company_address: companyAddress,
    company_representative: company?.representative_name || '',
    company_representative_kana: company?.representative_name_kana || '',
    company_email: company?.representative_email || '',
    // 事業所情報
    office_name: office?.name || '',
    office_address: officeAddress,
    office_phone: office?.phone || '',
    // システム
    today,
    // カスタム情報
    ...Object.fromEntries(
      Object.entries(customData).map(([k, v]) => [`custom_${k}`, v])
    ),
  }

  let result = content
  for (const [key, value] of Object.entries(variables)) {
    result = result.split(`{{${key}}}`).join(value)
  }

  return result
}

/**
 * プレビュー用: 未置換の {{...}} をオレンジ色でハイライト表示する
 */
export function highlightUnreplacedVariables(html: string): string {
  return html.replace(
    /\{\{([^}]+)\}\}/g,
    '<span style="background:#fef3c7;color:#92400e;padding:0.1em 0.3em;border-radius:0.3em;font-weight:600;font-size:0.9em;" title="未設定の変数">{{$1}}</span>'
  )
}
