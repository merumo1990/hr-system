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
 * テーブルの列幅をプレビューと同じ比率でA4印刷用に%変換したHTMLを返す
 * TipTapが <col style="width: Xpx"> に保存したピクセル幅をそのまま比率変換することで
 * 画面プレビューの罫線位置を忠実に再現する
 */
/** style属性の文字列からpx幅を取り出すヘルパー */
function parsePxFromStyle(styleAttr: string | null, prop: string): number {
  if (!styleAttr) return 0
  const m = new RegExp(`${prop}:\\s*([\\d.]+)px`).exec(styleAttr)
  return m ? parseFloat(m[1]) : 0
}

export function prepareHtmlForPrint(htmlContent: string): string {
  const host = document.createElement('div')
  host.style.cssText = [
    'position:fixed', 'top:-9999px', 'left:0',
    'width:643px', // A4コンテンツ幅(170mm@96dpi)に固定 → Puppeteerと一致
    'visibility:hidden', 'pointer-events:none', 'z-index:-9999',
  ].join(';')
  document.body.appendChild(host)
  host.innerHTML = htmlContent

  host.querySelectorAll('table').forEach((table) => {
    const t = table as HTMLTableElement

    const cols = Array.from(t.querySelectorAll('colgroup > col')) as HTMLElement[]
    if (cols.length === 0) return

    const firstRow = t.querySelector('tr')
    const firstCells = firstRow
      ? Array.from(firstRow.querySelectorAll('td, th')) as HTMLElement[]
      : []

    let rawWidths: number[] = []

    // 優先1: <col style="width: Xpx"> を getAttribute で直接読む（CSSOM非依存）
    rawWidths = cols.map(col => parsePxFromStyle(col.getAttribute('style'), 'width'))

    // 優先2: td/th の style="min-width: Xpx" を getAttribute で読む
    if (!rawWidths.every(w => w > 0) && firstCells.length === cols.length) {
      rawWidths = firstCells.map(cell => {
        const styleAttr = cell.getAttribute('style') || ''
        return parsePxFromStyle(styleAttr, 'min-width') ||
               parsePxFromStyle(styleAttr, 'width')
      })
    }

    // min-width等を除去してfixed layout適用
    t.style.tableLayout = 'fixed'
    t.style.width = '100%'
    t.style.minWidth = '0'
    t.querySelectorAll('td, th').forEach(cell => {
      (cell as HTMLElement).style.minWidth = '0'
    })

    const totalPx = rawWidths.reduce((s, w) => s + w, 0)

    if (totalPx > 0 && rawWidths.every(w => w > 0)) {
      // 読み取ったpx値を%に変換 → プレビューと同じ列比率
      cols.forEach((col, i) => {
        col.style.width = `${(rawWidths[i] / totalPx * 100).toFixed(3)}%`
        col.style.minWidth = '0'
      })
    } else {
      // フォールバック: DOM実測（A4幅643pxで測定）
      const tableW = t.getBoundingClientRect().width
      if (tableW > 0 && firstCells.length === cols.length) {
        const total = firstCells.reduce((s, c) => s + c.getBoundingClientRect().width, 0)
        if (total > 0) {
          cols.forEach((col, i) => {
            col.style.width = `${(firstCells[i].getBoundingClientRect().width / total * 100).toFixed(3)}%`
            col.style.minWidth = '0'
          })
          return
        }
      }
      // 均等分割
      const pct = (100 / cols.length).toFixed(3)
      cols.forEach(col => { col.style.width = `${pct}%`; col.style.minWidth = '0' })
    }
  })

  const result = host.innerHTML
  document.body.removeChild(host)
  return result
}

/** PDFに使用するCSSスタイル */
const PDF_STYLES = `
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 0;
    position: relative;
    font-family: 'Hiragino Kaku Gothic Pro', 'Meiryo', 'Yu Gothic', 'Noto Sans JP', sans-serif;
    font-size: 9pt; line-height: 1.6; color: #333;
  }
  h1 { font-size: 14pt; font-weight: 800; margin: 1.2em 0 0.8em; }
  h2 { font-size: 12pt; font-weight: 700; margin: 1em 0 0.6em; }
  h3 { font-size: 10pt; font-weight: 600; margin: 0.8em 0 0.5em; }
  p { margin: 0.5em 0; }
  table { width: 100%; border-collapse: collapse; margin: 1em 0; table-layout: fixed; }
  th, td { border: 1px solid #555; padding: 2pt 4pt; word-break: break-word; }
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
`

/** 合意済みスタンプのHTML生成（右上に固定表示・まっすぐ） */
function buildAgreedStampHtml(requestedAt: string | null, agreedAt: string | null): string {
  const fmt = (iso: string | null) => {
    if (!iso) return ''
    const d = new Date(iso)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  }
  const reqStr = fmt(requestedAt)
  const agrStr = fmt(agreedAt)
  const RED = 'rgba(185, 28, 28, 0.85)'

  return `
<div style="
  position: absolute;
  top: 0;
  right: 0;
  width: 160px;
  height: 160px;
  border: 4px solid ${RED};
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
  pointer-events: none;
  font-family: 'Hiragino Kaku Gothic Pro', 'Meiryo', 'Yu Gothic', sans-serif;
">
  <div style="
    width: 142px;
    height: 142px;
    border: 3px solid ${RED};
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  ">
    <div style="width:80%;border-bottom:1.5px solid ${RED};padding-bottom:5px;margin-bottom:5px;text-align:center;color:${RED};">
      <div style="font-size:5.5pt;font-weight:700;letter-spacing:0.06em;margin-bottom:2px;">依頼日時</div>
      ${reqStr ? `<div style="font-size:5pt;letter-spacing:0.02em;">${reqStr}</div>` : '<div style="font-size:5pt;color:transparent;">-</div>'}
    </div>
    <div style="font-size:19pt;font-weight:900;color:${RED};letter-spacing:0.08em;line-height:1;">合意済み</div>
    <div style="width:80%;border-top:1.5px solid ${RED};padding-top:5px;margin-top:5px;text-align:center;color:${RED};">
      ${agrStr ? `<div style="font-size:5pt;letter-spacing:0.02em;margin-bottom:2px;">${agrStr}</div>` : '<div style="font-size:5pt;color:transparent;">-</div>'}
      <div style="font-size:5.5pt;font-weight:700;letter-spacing:0.06em;">署名日時</div>
    </div>
  </div>
</div>`
}

/**
 * ドキュメントコンテンツをA4 PDFとして直接ダウンロードする
 * サーバーサイドでPuppeteerを使用するため印刷ダイアログは表示されない
 * @param isAgreed true の場合、右上に合意済みスタンプを押印する
 * @param requestedAt 合意依頼日時（ISO文字列）
 * @param agreedAt 署名日時（ISO文字列）
 */
export async function downloadDocumentAsPdf(
  htmlContent: string,
  title: string,
  isAgreed = false,
  requestedAt: string | null = null,
  agreedAt: string | null = null,
): Promise<void> {
  if (typeof window === 'undefined') return

  const processedHtml = prepareHtmlForPrint(htmlContent)

  const fullHtml = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <style>${PDF_STYLES}</style>
</head>
<body>${processedHtml}${isAgreed ? buildAgreedStampHtml(requestedAt, agreedAt) : ''}</body>
</html>`

  try {
    const res = await fetch('/api/pdf/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ htmlContent: fullHtml, filename: title }),
    })

    if (!res.ok) throw new Error(`PDF生成失敗: ${res.status}`)

    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${title}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  } catch (err) {
    console.error('[downloadDocumentAsPdf]', err)
    alert('PDFのダウンロードに失敗しました。しばらくしてから再試行してください。')
  }
}
