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

/**
 * TipTapの<colgroup>内のpx列幅を比率(%)に変換する
 * これにより画面幅とは無関係にA4でも同じ列比率が維持される
 */
function convertColWidthsToPercent(html: string): string {
  return html.replace(/<colgroup[^>]*>[\s\S]*?<\/colgroup>/gi, (colGroup) => {
    // width: Xpx の値を収集（min-width は除外）
    const widths: number[] = []
    const scanRe = /(?<!min-)width\s*:\s*(\d+(?:\.\d+)?)\s*px/gi
    let m: RegExpExecArray | null
    while ((m = scanRe.exec(colGroup)) !== null) {
      widths.push(parseFloat(m[1]))
    }
    if (widths.length === 0) return colGroup
    const total = widths.reduce((s, v) => s + v, 0)
    if (total === 0) return colGroup

    // width: Xpx → width: X% に置換
    let i = 0
    return colGroup.replace(/(?<!min-)width\s*:\s*\d+(?:\.\d+)?\s*px/gi, () => {
      if (i >= widths.length) return 'width: auto'
      const pct = (widths[i++] / total * 100).toFixed(3)
      return `width: ${pct}%`
    })
  })
}

/**
 * ドキュメントコンテンツをA4サイズのPDFとして印刷ダイアログを開く
 * ブラウザの「PDFに保存」からダウンロード可能
 */
export function printDocumentAsPdf(htmlContent: string, title: string): void {
  if (typeof window === 'undefined') return

  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    alert('ポップアップがブロックされています。\nブラウザの設定でこのサイトのポップアップを許可してから再試行してください。')
    return
  }

  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  // <col>のpx幅を%に変換し、テーブルのmin-widthインラインスタイルを除去
  const processedHtml = convertColWidthsToPercent(htmlContent)
    // <table style="min-width: Xpx"> のmin-widthを除去
    .replace(/(<table\b[^>]*?)(\s*min-width\s*:\s*\d+(?:\.\d+)?px\s*;?\s*)/gi, '$1')
    // <td/th style="min-width: Xpx"> のmin-widthを除去
    .replace(/(<t[dh]\b[^>]*?)(\s*min-width\s*:\s*\d+(?:\.\d+)?px\s*;?\s*)/gi, '$1')

  const printHtml = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <title>${safeTitle}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0; padding: 0;
      font-family: 'Hiragino Kaku Gothic Pro', 'Meiryo', 'Yu Gothic', 'Noto Sans JP', sans-serif;
      font-size: 10pt; line-height: 1.8; color: #333;
    }
    h1 { font-size: 16pt; font-weight: 800; margin: 1.2em 0 0.8em; }
    h2 { font-size: 14pt; font-weight: 700; margin: 1em 0 0.6em; }
    h3 { font-size: 12pt; font-weight: 600; margin: 0.8em 0 0.5em; }
    p { margin: 0.5em 0; }
    table {
      width: 100%; border-collapse: collapse; margin: 1em 0; table-layout: fixed;
    }
    th, td {
      border: 1px solid #555; padding: 4pt 6pt;
      word-break: break-word; overflow: hidden;
    }
    th { background: #f3f4f6; font-weight: 700; }
    ul, ol { padding-left: 1.5em; margin: 0.5em 0; }
    li { margin: 0.2em 0; }
    strong { font-weight: 700; }
    em { font-style: italic; }
    u { text-decoration: underline; }
    s { text-decoration: line-through; }
    [style*="text-align: center"] { text-align: center !important; }
    [style*="text-align: right"] { text-align: right !important; }
    [style*="text-align: left"] { text-align: left !important; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
${processedHtml}
<script>
  window.onload = function() {
    setTimeout(function() { window.print(); }, 300);
  };
<\/script>
</body>
</html>`

  printWindow.document.open()
  printWindow.document.write(printHtml)
  printWindow.document.close()
}
