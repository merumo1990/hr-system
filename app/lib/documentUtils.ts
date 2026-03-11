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
 * DOMで一時レンダリングしてテーブル列幅を実測し、印刷用に%変換したHTMLを返す
 * これにより画面プレビューと同じ列比率をA4でも維持できる
 */
function prepareHtmlForPrint(htmlContent: string): string {
  // A4印刷幅（170mm）で計測することで画面幅に依存せず正確な列比率を取得
  const host = document.createElement('div')
  host.style.cssText = [
    'position:fixed', 'top:-9999px', 'left:0',
    'width:170mm', 'visibility:hidden', 'pointer-events:none', 'z-index:-9999',
  ].join(';')
  document.body.appendChild(host)
  host.innerHTML = htmlContent

  // A4印刷時の最小列幅(CSSピクセル): 9ptフォントで「時間外労働」(5文字)+padding分
  const MIN_COL_PX = 80

  host.querySelectorAll('table').forEach((table) => {
    const t = table as HTMLTableElement
    // fixed layoutを強制してmin-widthを無効化
    t.style.tableLayout = 'fixed'
    t.style.width = '100%'
    t.style.minWidth = '0'
    t.querySelectorAll('td, th').forEach((cell) => {
      (cell as HTMLElement).style.minWidth = '0'
    })

    // A4幅でのテーブル実測幅と各列幅を取得
    const tableW = t.getBoundingClientRect().width
    if (tableW <= 0) return

    const cols = Array.from(t.querySelectorAll('colgroup > col')) as HTMLElement[]
    if (cols.length === 0) return

    const firstRow = t.querySelector('tr')
    const firstCells = firstRow ? Array.from(firstRow.querySelectorAll('td, th')) as HTMLElement[] : []

    let widths: number[]
    if (firstCells.length === cols.length) {
      widths = firstCells.map(cell => cell.getBoundingClientRect().width)
    } else {
      widths = cols.map(() => tableW / cols.length)
    }

    // 最小列幅を保証: 狭すぎる列を80pxに引き上げ、最も広い列から補填
    let excess = widths.reduce((acc, w) => acc + Math.max(0, MIN_COL_PX - w), 0)
    widths = widths.map(w => Math.max(w, MIN_COL_PX))

    if (excess > 0) {
      const sortedIdx = widths
        .map((w, i) => ({ w, i }))
        .filter(({ w }) => w > MIN_COL_PX)
        .sort((a, b) => b.w - a.w)
        .map(({ i }) => i)

      for (const idx of sortedIdx) {
        if (excess <= 0) break
        const maxReduce = widths[idx] - MIN_COL_PX
        const reduce = Math.min(maxReduce, excess)
        widths[idx] -= reduce
        excess -= reduce
      }
    }

    // %に変換して適用
    const total = widths.reduce((s, w) => s + w, 0)
    cols.forEach((col, i) => {
      col.style.width = `${(widths[i] / total * 100).toFixed(3)}%`
      col.style.minWidth = '0'
    })
  })

  const result = host.innerHTML
  document.body.removeChild(host)
  return result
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

  // DOM実測で列幅を%変換・min-widthを除去した印刷用HTML
  const processedHtml = prepareHtmlForPrint(htmlContent)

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
      font-size: 9pt; line-height: 1.6; color: #333;
    }
    h1 { font-size: 14pt; font-weight: 800; margin: 1.2em 0 0.8em; }
    h2 { font-size: 12pt; font-weight: 700; margin: 1em 0 0.6em; }
    h3 { font-size: 10pt; font-weight: 600; margin: 0.8em 0 0.5em; }
    p { margin: 0.5em 0; }
    table {
      width: 100%; border-collapse: collapse; margin: 1em 0; table-layout: fixed;
    }
    th, td {
      border: 1px solid #555; padding: 2pt 4pt; word-break: break-word;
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
