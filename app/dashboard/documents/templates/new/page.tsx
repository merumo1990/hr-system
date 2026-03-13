'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { EMPLOYEE_VARIABLES } from '@/app/components/DocumentEditor'
import { supabase } from '@/lib/supabase'

// SSRを無効にしてTipTapをロード（SSR非対応のため必須）
const DocumentEditor = dynamic(() => import('@/app/components/DocumentEditor'), { ssr: false })

const BLANK_CONTENT = '<p>ここにテンプレートの内容を入力してください。</p><p>従業員情報は右側のパネルから変数として挿入できます。</p>'

// 雛形テンプレート定義
const PRESET_TEMPLATES = [
  {
    id: 'blank',
    label: '空白',
    icon: '📄',
    description: '白紙から作成',
    name: '',
    requires_agreement: false,
    content: BLANK_CONTENT,
  },
  {
    id: 'employment_contract',
    label: '雇用契約書',
    icon: '📝',
    description: '雇用契約書 兼 労働条件通知書の雛形',
    name: '雇用契約書 兼 労働条件通知書',
    requires_agreement: true,
    content: `<h2 style="text-align:center">雇用契約書　兼　労働条件通知書</h2>
<p>　{{company_name}}（以下「甲」という）と{{last_name}}{{first_name}}（以下「乙」という）は以下の条件に基づき雇用契約（以下「本契約」という）を締結する。</p>
<table>
<tbody>
<tr><td><strong>第1条</strong></td><td><strong>雇用形態</strong></td><td>{{employment_type}}</td></tr>
<tr><td><strong>第2条</strong></td><td><strong>雇用期間</strong></td><td>期間の定めなし（60歳定年制および65歳までの継続雇用制度を運用する）</td></tr>
<tr><td><strong>第3条</strong></td><td><strong>職務内容</strong></td><td>会社の定めるすべての業務（配置転換等を含む）</td></tr>
<tr><td><strong>第4条</strong></td><td><strong>試用期間</strong></td><td>{{join_date}}から3ヶ月<br>試用期間中に会社が不適当と認めた場合は試用期間を延長もしくは本採用を見送る場合がある。</td></tr>
<tr><td><strong>第5条</strong></td><td><strong>就業場所</strong></td><td>{{location}}<br>変更の範囲：会社の定めるすべての場所（配置転換等を含む）</td></tr>
<tr><td rowspan="5"><strong>第6条</strong></td><td rowspan="5"><strong>勤　務</strong></td><td><strong>勤務時間：</strong>フレックスタイム制（コアタイムなし）<br>1日の標準労働時間は8時間とし、始業・終業の時刻は労働者の決定に委ねる。<br>労働時間の清算期間は毎月1日から月末までとする。</td></tr>
<tr><td><strong>休憩：</strong>勤務の途中で1時間</td></tr>
<tr><td><strong>休日：</strong>土・日曜日及び祝祭日、その他会社が指定する日<br>但し、業務の都合により上記休日を変更させ就業する場合がある。</td></tr>
<tr><td><strong>時間外労働：</strong>業務の都合により、協定で定める範囲での時間外労働・休日労働を命じる場合がある。</td></tr>
<tr><td><strong>休暇：</strong>①年次有給休暇（毎年4月1日または10月1日付での一斉付与）<br>②法定休暇（育児・介護休業等）<br>③特別休暇（詳細は就業規則による）</td></tr>
<tr><td rowspan="7"><strong>第7条</strong></td><td rowspan="7"><strong>給　料</strong></td><td><strong>基本給：</strong>月額　　　　　　　円<br>固定割増賃金：月額　　　　　　　円</td></tr>
<tr><td><strong>計：</strong>月額　　　　　　　円</td></tr>
<tr><td><strong>通勤手当：</strong>原則、就労場所までの実費支給とする。ただし、会社が必要と認めた場合は定期代を支給する場合がある。</td></tr>
<tr><td><strong>給与改定：</strong>年2回（6月、11月）<br>但し会社の業績または個人の成績により改定しない場合がある。</td></tr>
<tr><td><strong>割増賃金：</strong>法定通り</td></tr>
<tr><td><strong>締支払日：</strong>毎月末締当月25日（銀行が休日のときはその前日）支払</td></tr>
<tr><td><strong>支払方法：</strong>乙が指定する金融機関へ振込</td></tr>
<tr><td><strong>第8条</strong></td><td><strong>退職・解雇</strong></td><td>退職および解雇に関する事項は就業規則に定めるところによる。</td></tr>
<tr><td><strong>第9条</strong></td><td><strong>保険関係</strong></td><td>健康保険　厚生年金　雇用保険へ加入（労災保険は事業所に適用）</td></tr>
<tr><td><strong>第10条</strong></td><td><strong>就業規則</strong></td><td>その他　勤務上の詳細な規程は就業規則に定めるところによる。</td></tr>
<tr><td><strong>第11条</strong></td><td><strong>特約事項</strong></td><td>本契約に規定されていない事項は、甲乙協議の上、定めるものとする。<br>本契約は{{join_date}}より運用する。</td></tr>
</tbody>
</table>
<p>　</p>
<p>以上の合意を証するため本契約書を2通作成し、甲乙の両当事者記名・捺印の上、各々1通を保有する。</p>
<p>　</p>
<table>
<tbody>
<tr><td rowspan="3"><strong>（甲）</strong></td><td><strong>所在地</strong></td><td>　</td></tr>
<tr><td><strong>会社名</strong></td><td>{{company_name}}</td></tr>
<tr><td><strong>代表者</strong></td><td>　　　　　　　　　　　　印</td></tr>
</tbody>
</table>
<p>　</p>
<table>
<tbody>
<tr><td rowspan="2"><strong>（乙）</strong></td><td><strong>住所</strong></td><td>　</td></tr>
<tr><td><strong>氏名</strong></td><td>{{last_name}}　{{first_name}}　　　　印</td></tr>
</tbody>
</table>`,
  },
  {
    id: 'nda',
    label: '秘密保持契約',
    icon: '🔒',
    description: '秘密保持契約書（NDA）の雛形',
    name: '秘密保持契約書',
    requires_agreement: true,
    content: `<h2 style="text-align:center">秘密保持契約書</h2>
<p>　{{company_name}}（以下「会社」という）と{{last_name}}{{first_name}}（以下「従業員」という）は、従業員の業務遂行に際して取り扱う会社の機密情報の保持について、以下のとおり合意する。</p>
<table>
<tbody>
<tr><td><strong>第1条</strong></td><td><strong>定義</strong></td><td>本契約における「機密情報」とは、会社が従業員に開示または従業員が業務上知り得た、技術上または営業上の一切の情報をいう。</td></tr>
<tr><td><strong>第2条</strong></td><td><strong>秘密保持義務</strong></td><td>従業員は、機密情報を第三者に開示・漏洩してはならず、業務目的以外に使用してはならない。</td></tr>
<tr><td><strong>第3条</strong></td><td><strong>退職後の義務</strong></td><td>従業員は退職後も本契約の義務を負い、機密情報を利用した競業行為を行ってはならない。</td></tr>
<tr><td><strong>第4条</strong></td><td><strong>情報の返還</strong></td><td>会社から求められた場合、または退職時において、機密情報が記録された一切の媒体を会社に返還するものとする。</td></tr>
<tr><td><strong>第5条</strong></td><td><strong>違反時の措置</strong></td><td>本契約に違反した場合、会社は損害賠償請求その他法的措置を取ることができる。</td></tr>
</tbody>
</table>
<p>　</p>
<p>本契約成立の証として、以下に署名する。</p>
<p>締結日：{{today}}</p>
<p>　</p>
<table>
<tbody>
<tr><td><strong>会社名</strong></td><td>{{company_name}}</td></tr>
<tr><td><strong>従業員氏名</strong></td><td>{{last_name}}　{{first_name}}　　　　印</td></tr>
<tr><td><strong>所属部署</strong></td><td>{{department}}</td></tr>
<tr><td><strong>役職</strong></td><td>{{position}}</td></tr>
<tr><td><strong>入社日</strong></td><td>{{join_date}}</td></tr>
</tbody>
</table>`,
  },
  {
    id: 'offer_letter',
    label: '労働条件通知書',
    icon: '📋',
    description: '労働条件通知書の雛形（通知のみ）',
    name: '労働条件通知書',
    requires_agreement: false,
    content: `<h2 style="text-align:center">労働条件通知書</h2>
<p>　{{last_name}}{{first_name}} 殿</p>
<p>　{{today}}付けで、以下の労働条件にてご就業いただくことをお知らせします。</p>
<table>
<tbody>
<tr><th>項目</th><th>内容</th></tr>
<tr><td><strong>雇用形態</strong></td><td>{{employment_type}}</td></tr>
<tr><td><strong>所属部署</strong></td><td>{{department}}</td></tr>
<tr><td><strong>役職</strong></td><td>{{position}}</td></tr>
<tr><td><strong>就業場所</strong></td><td>{{location}}</td></tr>
<tr><td><strong>就業開始日</strong></td><td>{{join_date}}</td></tr>
<tr><td><strong>就業時間</strong></td><td>所定労働時間8時間（詳細は就業規則に準ずる）</td></tr>
<tr><td><strong>休日</strong></td><td>土日祝日・年末年始・夏季休暇（詳細は就業規則に準ずる）</td></tr>
<tr><td><strong>賃金</strong></td><td>月給制（詳細は給与明細にてご確認ください）</td></tr>
<tr><td><strong>社会保険</strong></td><td>健康保険・厚生年金・雇用保険・労災保険</td></tr>
</tbody>
</table>
<p>　</p>
<p>{{company_name}}</p>`,
  },
]

export default function NewTemplatePage() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)
  const [form, setForm] = useState({
    name: '',
    admin_name: '',
    requires_agreement: false,
    created_by: '',
  })
  const [content, setContent] = useState(BLANK_CONTENT)
  const [activeCategory, setActiveCategory] = useState('すべて')
  const [customVars, setCustomVars] = useState<{ label: string; variable: string; category: string }[]>([])
  const [varSearch, setVarSearch] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  // EMPLOYEE_VARIABLESで既にカバーされている固定フィールド名
  const FIXED_VAR_NAMES = new Set(['last_name', 'first_name', 'name', 'email', 'department', 'department_code', 'position', 'employment_type', 'location', 'status', 'join_date'])

  // カスタムフィールドをSupabaseから取得して変数リストに追加（固定フィールドは除外）
  useEffect(() => {
    supabase
      .from('form_fields')
      .select('field_name, field_label')
      .eq('is_active', true)
      .order('order_index')
      .then(({ data }) => {
        if (data) {
          setCustomVars(data
            .filter(f => !FIXED_VAR_NAMES.has(f.field_name))
            .map(f => ({
              label: f.field_label,
              variable: `{{custom_${f.field_name}}}`,
              category: 'カスタム情報',
            })))
        }
      })
  }, [])

  function applyPreset(preset: typeof PRESET_TEMPLATES[0]) {
    setSelectedPreset(preset.id)
    setContent(preset.content)
    if (preset.name) setForm(f => ({ ...f, name: preset.name, requires_agreement: preset.requires_agreement }))
  }

  // エディタへ変数挿入（クリップボード経由 or テキスト挿入）
  function handleInsertVariable(variable: string) {
    // カーソル位置に挿入するためのカスタムイベントを発火
    const event = new CustomEvent('insertVariable', { detail: variable })
    document.dispatchEvent(event)
  }

  async function handleSave(status: string) {
    if (!form.name.trim()) {
      alert('テンプレート名（従業員向け）は必須です')
      return
    }
    setSaving(true)

    const { error } = await supabase.from('document_templates').insert({
      name: form.name,
      admin_name: form.admin_name || null,
      requires_agreement: form.requires_agreement,
      content,
      status,
      created_by: form.created_by || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })

    if (error) {
      alert('保存に失敗しました: ' + error.message)
      setSaving(false)
      return
    }
    router.push('/dashboard/documents/templates')
  }

  // 全変数（固定 + カスタム）を結合
  const allVars = [...EMPLOYEE_VARIABLES, ...customVars]
  const categories = ['すべて', ...new Set(allVars.map(v => v.category))]
  const filteredVars = allVars
    .filter(v => activeCategory === 'すべて' || v.category === activeCategory)
    .filter(v => !varSearch || v.label.includes(varSearch) || v.variable.includes(varSearch))

  const inputStyle = {
    width: '100%',
    padding: '1.2rem 1.5rem',
    fontSize: '1.6rem',
    border: '2px solid #e5e7eb',
    borderRadius: '1rem',
    outline: 'none',
    boxSizing: 'border-box' as const,
  }

  const labelStyle = {
    display: 'block',
    fontSize: '1.4rem',
    fontWeight: 600,
    color: '#555',
    marginBottom: '0.8rem',
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{
          background: 'white',
          padding: '2rem 3rem',
          borderRadius: '2rem',
          marginBottom: '3rem',
          boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.4rem' }}>
              <Link href="/dashboard/documents/templates" style={{ color: '#667eea', textDecoration: 'none' }}>書類テンプレート一覧</Link>
              {' › '}新規作成
            </div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, color: '#333' }}>書類テンプレートの作成</h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={() => router.push('/dashboard/documents/templates')}
              style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              ← 戻る
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

          {/* メインエリア */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* 基本設定 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>基本設定</div>
              </div>
              <div style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div>
                  <label style={labelStyle}>
                    従業員向けテンプレート名（従業員にも公開されます）
                    <span style={{ color: '#ef4444', marginLeft: '0.5rem' }}>必須</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="例：雇用契約書、条件通知書"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>管理者向けテンプレート名（従業員には公開されません）</label>
                  <input
                    type="text"
                    value={form.admin_name}
                    onChange={(e) => setForm(f => ({ ...f, admin_name: e.target.value }))}
                    placeholder="例：雇用契約書（正社員2020入社以降）、条件通知書（外国籍アルバイト用）"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>このテンプレートで作成される書類のタイプ</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '1.2rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        checked={form.requires_agreement}
                        onChange={() => setForm(f => ({ ...f, requires_agreement: true }))}
                        style={{ marginTop: '0.3rem', accentColor: '#667eea', width: '18px', height: '18px' }}
                      />
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>合意が必要な書類</div>
                        <div style={{ fontSize: '1.3rem', color: '#777', marginTop: '0.3rem' }}>
                          従業員に書類の合意を行なってもらう必要のある書類を作成するためのテンプレートです。<br />
                          雇用契約と労働条件通知を併用する場合はこちらを選択してください。<br />
                          例）雇用契約書、秘密保持契約書
                        </div>
                      </div>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '1.2rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        checked={!form.requires_agreement}
                        onChange={() => setForm(f => ({ ...f, requires_agreement: false }))}
                        style={{ marginTop: '0.3rem', accentColor: '#667eea', width: '18px', height: '18px' }}
                      />
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>合意が要らない書類</div>
                        <div style={{ fontSize: '1.3rem', color: '#777', marginTop: '0.3rem' }}>
                          従業員に通知し既読の確認のみで完了する書類を作成するためのテンプレートです。<br />
                          例）辞令、労働条件通知
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>作成者</label>
                  <input
                    type="text"
                    value={form.created_by}
                    onChange={(e) => setForm(f => ({ ...f, created_by: e.target.value }))}
                    placeholder="作成者名"
                    style={{ ...inputStyle, maxWidth: '300px' }}
                  />
                </div>
              </div>
            </div>

            {/* 雛形選択 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>雛形から開始（任意）</div>
                <div style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.75)', marginTop: '0.3rem' }}>選択すると本文と設定が自動入力されます</div>
              </div>
              <div style={{ padding: '1.5rem 2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                {PRESET_TEMPLATES.map(preset => (
                  <button
                    key={preset.id}
                    onClick={() => applyPreset(preset)}
                    style={{
                      padding: '1rem 1.5rem',
                      background: selectedPreset === preset.id ? '#e0e7ff' : '#f9fafb',
                      border: `2px solid ${selectedPreset === preset.id ? '#667eea' : '#e5e7eb'}`,
                      borderRadius: '1rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      minWidth: '150px',
                    }}
                  >
                    <div style={{ fontSize: '2rem', marginBottom: '0.4rem' }}>{preset.icon}</div>
                    <div style={{ fontSize: '1.4rem', fontWeight: 700, color: selectedPreset === preset.id ? '#4338ca' : '#333' }}>{preset.label}</div>
                    <div style={{ fontSize: '1.1rem', color: '#888', marginTop: '0.2rem' }}>{preset.description}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* レイアウト（エディタ） */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>
                  レイアウト <span style={{ fontSize: '1.2rem', fontWeight: 400, marginLeft: '0.5rem', opacity: 0.8 }}>必須</span>
                </div>
              </div>
              <div style={{ padding: '2rem' }}>
                <div style={{ fontSize: '1.3rem', color: '#777', marginBottom: '1.5rem', background: '#fffbeb', padding: '1rem 1.5rem', borderRadius: '0.8rem', borderLeft: '3px solid #f59e0b' }}>
                  💡 右側のパネルから従業員情報を変数として挿入できます。変数は書類送付時に実際の従業員データに置換されます。表はツールバーの「＋表を挿入」から追加、セル選択後に結合・分割できます。
                </div>
                <DocumentEditor content={content} onChange={setContent} />
              </div>
            </div>

            {/* 保存ボタン */}
            <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end' }}>
              <button
                onClick={() => router.push('/dashboard/documents/templates')}
                style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                キャンセル
              </button>
              <button
                onClick={() => handleSave('未使用')}
                disabled={saving}
                style={{ padding: '1.2rem 3rem', background: '#f3f4f6', color: '#374151', border: '2px solid #d1d5db', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                下書き保存
              </button>
              <button
                onClick={() => handleSave('使用中')}
                disabled={saving}
                style={{
                  padding: '1.2rem 3rem',
                  background: saving ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '1rem',
                  fontSize: '1.6rem',
                  fontWeight: 'bold',
                  cursor: saving ? 'not-allowed' : 'pointer',
                  boxShadow: saving ? 'none' : '0 4px 15px rgba(102,126,234,0.4)',
                }}
              >
                {saving ? '保存中...' : '作成する'}
              </button>
            </div>
          </div>

          {/* 変数パネル（エディタ下） */}
          <div>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.2rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                <div>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>変数を挿入</div>
                  <div style={{ fontSize: '1.1rem', color: 'rgba(255,255,255,0.7)', marginTop: '0.2rem' }}>エディタにカーソルを置いてからタグをクリック → その位置に挿入されます</div>
                </div>
                {/* 検索（ヘッダー内に配置） */}
                <input
                  type="text"
                  placeholder="🔍 変数を検索..."
                  value={varSearch}
                  onChange={e => setVarSearch(e.target.value)}
                  style={{ marginLeft: 'auto', width: '220px', padding: '0.6rem 1rem', fontSize: '1.3rem', border: 'none', borderRadius: '0.6rem', outline: 'none', boxSizing: 'border-box' as const, background: 'rgba(255,255,255,0.2)', color: 'white' }}
                />
              </div>

              {/* カテゴリタブ */}
              <div style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid #e5e7eb', overflowX: 'auto' }}>
                {categories.map(cat => (
                  <button key={cat} onClick={() => setActiveCategory(cat)} style={{ flex: 'none', padding: '0.6rem 1.2rem', background: activeCategory === cat ? '#f0f0ff' : 'white', color: activeCategory === cat ? '#667eea' : '#888', border: 'none', borderBottom: activeCategory === cat ? '2px solid #667eea' : '2px solid transparent', fontSize: '1.2rem', fontWeight: activeCategory === cat ? 700 : 400, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {cat}
                  </button>
                ))}
              </div>

              {/* 変数タグ一覧（横並び・折り返し） */}
              <div style={{ padding: '1.2rem 1.5rem' }}>
                {filteredVars.length === 0 ? (
                  <div style={{ fontSize: '1.3rem', color: '#999', padding: '1rem 0' }}>該当なし</div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                    {filteredVars.map(v => (
                      <button
                        key={v.variable}
                        onMouseDown={e => { e.preventDefault(); document.dispatchEvent(new CustomEvent('insertVariable', { detail: v.variable })); setCopied(v.variable); setTimeout(() => setCopied(null), 1000) }}
                        title={v.variable}
                        style={{ padding: '0.5rem 1rem', background: copied === v.variable ? '#d1fae5' : '#f0f4ff', color: copied === v.variable ? '#065f46' : '#667eea', border: `1px solid ${copied === v.variable ? '#a7f3d0' : '#c7d2fe'}`, borderRadius: '2rem', fontSize: '1.25rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.15s' }}
                      >
                        {copied === v.variable ? '✓ 挿入済み' : v.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ padding: '0.8rem 1.5rem', borderTop: '1px solid #e5e7eb', fontSize: '1.1rem', color: '#999' }}>
                💡 エディタで挿入位置をクリックしてカーソルを合わせてから、タグをクリックすると直接挿入されます。ホバーで変数名を確認できます。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
