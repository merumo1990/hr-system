'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

// ─── 型定義 ───────────────────────────────────────────────
type FormType = 'koyo-shutoku' | 'koyo-soshitsu' | 'shakai-shutoku' | 'shakai-soshitsu'
type Step = 1 | 2 | 3 | 4

interface Employee {
  id: number
  last_name: string
  first_name: string
  name: string
  email: string
  gender: string
  join_date: string
  employment_type: string
  department: string
  status: string
}

interface CustomData {
  field_name: string
  field_value: string
}

interface PerEmpData {
  // 雇用保険資格取得
  hihokensha_number?: string
  hihokensha_kind?: string      // 1=一般 2=短時間 3=日雇
  shokushu?: string
  chingin_form?: string         // 1=月給 2=週給 3=日給 4=時給
  chingin_amount?: string
  weekly_hours?: string
  koyokikan_sadame?: string     // 1=あり 2=なし
  koyokikan_period?: string
  // 雇用保険資格喪失
  shikkaku_date?: string
  soshitsu_reason?: string      // 1=離職以外 2=3以外の離職 3=事業主都合
  rishokuhyo?: string           // 1=あり 2=なし
  // 社会保険共通
  seiriNumber?: string
  hoken_kind?: string           // 1=健保厚年 2=健保のみ 3=厚年のみ
  shutoku_date?: string
  hoshu_tsuka?: string
  hoshu_genbutsu?: string
  shakai_soshitsu_date?: string
  shakai_soshitsu_reason?: string // 1=死亡 2=退職 3=75歳到達 4=適用除外 5=その他
}

interface CompanyInfo {
  submitDate: string
  // 雇用保険
  koyoJigyoshoNumber: string
  // 社会保険
  shakaiSeiriKigo: string
  shakaiJigyoshoNumber: string
}

// ─── 書類定義 ─────────────────────────────────────────────
const FORM_TYPES = [
  {
    id: 'koyo-shutoku' as FormType,
    label: '雇用保険\n被保険者資格取得届',
    icon: '📋',
    category: '雇用保険',
    color: '#3b82f6',
    bg: '#eff6ff',
    border: '#bfdbfe',
  },
  {
    id: 'koyo-soshitsu' as FormType,
    label: '雇用保険\n被保険者資格喪失届',
    icon: '📋',
    category: '雇用保険',
    color: '#ef4444',
    bg: '#fef2f2',
    border: '#fecaca',
  },
  {
    id: 'shakai-shutoku' as FormType,
    label: '健康保険・厚生年金保険\n被保険者資格取得届',
    icon: '🏥',
    category: '社会保険',
    color: '#10b981',
    bg: '#ecfdf5',
    border: '#a7f3d0',
  },
  {
    id: 'shakai-soshitsu' as FormType,
    label: '健康保険・厚生年金保険\n被保険者資格喪失届',
    icon: '🏥',
    category: '社会保険',
    color: '#f59e0b',
    bg: '#fffbeb',
    border: '#fde68a',
  },
]

// ─── CSV生成 ──────────────────────────────────────────────
function escapeCSV(v: string): string {
  if (v.includes(',') || v.includes('"') || v.includes('\n')) return `"${v.replace(/"/g, '""')}"`
  return v
}
function toCSVRow(cols: string[]): string {
  return cols.map(escapeCSV).join(',')
}
function formatDate(d: string): string {
  if (!d) return ''
  return d.replace(/-/g, '/')
}
function genderCode(g: string): string {
  if (g === '男性' || g === '男') return '1'
  if (g === '女性' || g === '女') return '2'
  return ''
}

function generateCSV(
  formType: FormType,
  employees: Employee[],
  customMap: Record<number, CustomData[]>,
  companyInfo: CompanyInfo,
  perEmpData: Record<number, PerEmpData>,
): string {
  const getCustom = (empId: number, key: string) =>
    customMap[empId]?.find(d => d.field_name === key)?.field_value ?? ''

  if (formType === 'koyo-shutoku') {
    const header = toCSVRow([
      '提出年月日', '事業所番号', '被保険者番号', '個人番号',
      '氏名カナ（姓）', '氏名カナ（名）', '氏名（姓）', '氏名（名）',
      '生年月日', '性別', '資格取得年月日',
      '被保険者種別', '雇用形態', '職種',
      '賃金支払形態', '賃金額', '週所定労働時間',
      '雇用期間の定め', '雇用予定期間',
    ])
    const rows = employees.map(emp => {
      const cd = perEmpData[emp.id] ?? {}
      const lastKana = getCustom(emp.id, 'last_name_kana') || getCustom(emp.id, 'business_last_name_kana')
      const firstKana = getCustom(emp.id, 'first_name_kana') || getCustom(emp.id, 'business_first_name_kana')
      const birthDate = getCustom(emp.id, 'birth_date')
      const empTypeCode = emp.employment_type?.includes('パート') || emp.employment_type?.includes('アルバイト') ? '2' : '1'
      return toCSVRow([
        formatDate(companyInfo.submitDate),
        companyInfo.koyoJigyoshoNumber,
        cd.hihokensha_number ?? '',
        '',
        lastKana, firstKana,
        emp.last_name || '', emp.first_name || '',
        formatDate(birthDate),
        genderCode(emp.gender),
        formatDate(emp.join_date),
        cd.hihokensha_kind ?? empTypeCode,
        emp.employment_type || '',
        cd.shokushu ?? '',
        cd.chingin_form ?? '1',
        cd.chingin_amount ?? '',
        cd.weekly_hours ?? '',
        cd.koyokikan_sadame ?? '2',
        cd.koyokikan_period ?? '',
      ])
    })
    return [header, ...rows].join('\r\n')
  }

  if (formType === 'koyo-soshitsu') {
    const header = toCSVRow([
      '提出年月日', '事業所番号', '被保険者番号', '個人番号',
      '氏名カナ（姓）', '氏名カナ（名）', '氏名（姓）', '氏名（名）',
      '生年月日', '性別', '離職年月日', '喪失原因', '離職票交付希望',
    ])
    const rows = employees.map(emp => {
      const cd = perEmpData[emp.id] ?? {}
      const lastKana = getCustom(emp.id, 'last_name_kana') || getCustom(emp.id, 'business_last_name_kana')
      const firstKana = getCustom(emp.id, 'first_name_kana') || getCustom(emp.id, 'business_first_name_kana')
      const birthDate = getCustom(emp.id, 'birth_date')
      return toCSVRow([
        formatDate(companyInfo.submitDate),
        companyInfo.koyoJigyoshoNumber,
        cd.hihokensha_number ?? '',
        '',
        lastKana, firstKana,
        emp.last_name || '', emp.first_name || '',
        formatDate(birthDate),
        genderCode(emp.gender),
        formatDate(cd.shikkaku_date ?? ''),
        cd.soshitsu_reason ?? '2',
        cd.rishokuhyo ?? '1',
      ])
    })
    return [header, ...rows].join('\r\n')
  }

  if (formType === 'shakai-shutoku') {
    const header = toCSVRow([
      '提出年月日', '事業所整理記号', '事業所番号', '被保険者整理番号',
      '氏名カナ（姓）', '氏名カナ（名）', '氏名（姓）', '氏名（名）',
      '生年月日', '性別', '種別', '資格取得年月日',
      '報酬月額（通貨）', '報酬月額（現物）',
    ])
    const rows = employees.map(emp => {
      const cd = perEmpData[emp.id] ?? {}
      const lastKana = getCustom(emp.id, 'last_name_kana') || getCustom(emp.id, 'business_last_name_kana')
      const firstKana = getCustom(emp.id, 'first_name_kana') || getCustom(emp.id, 'business_first_name_kana')
      const birthDate = getCustom(emp.id, 'birth_date')
      return toCSVRow([
        formatDate(companyInfo.submitDate),
        companyInfo.shakaiSeiriKigo,
        companyInfo.shakaiJigyoshoNumber,
        cd.seiriNumber ?? '',
        lastKana, firstKana,
        emp.last_name || '', emp.first_name || '',
        formatDate(birthDate),
        genderCode(emp.gender),
        cd.hoken_kind ?? '1',
        formatDate(cd.shutoku_date ?? emp.join_date),
        cd.hoshu_tsuka ?? '',
        cd.hoshu_genbutsu ?? '0',
      ])
    })
    return [header, ...rows].join('\r\n')
  }

  // shakai-soshitsu
  const header = toCSVRow([
    '提出年月日', '事業所整理記号', '事業所番号', '被保険者整理番号',
    '氏名カナ（姓）', '氏名カナ（名）', '氏名（姓）', '氏名（名）',
    '生年月日', '性別', '種別', '資格喪失年月日', '喪失原因',
  ])
  const rows = employees.map(emp => {
    const cd = perEmpData[emp.id] ?? {}
    const lastKana = getCustom(emp.id, 'last_name_kana') || getCustom(emp.id, 'business_last_name_kana')
    const firstKana = getCustom(emp.id, 'first_name_kana') || getCustom(emp.id, 'business_first_name_kana')
    const birthDate = getCustom(emp.id, 'birth_date')
    return toCSVRow([
      formatDate(companyInfo.submitDate),
      companyInfo.shakaiSeiriKigo,
      companyInfo.shakaiJigyoshoNumber,
      cd.seiriNumber ?? '',
      lastKana, firstKana,
      emp.last_name || '', emp.first_name || '',
      formatDate(birthDate),
      genderCode(emp.gender),
      cd.hoken_kind ?? '1',
      formatDate(cd.shakai_soshitsu_date ?? ''),
      cd.shakai_soshitsu_reason ?? '2',
    ])
  })
  return [header, ...rows].join('\r\n')
}

// ─── スタイル定数 ─────────────────────────────────────────
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '0.8rem 1rem', border: '1px solid #d1d5db',
  borderRadius: '0.5rem', fontSize: '1.4rem', outline: 'none', boxSizing: 'border-box',
}
const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#374151', marginBottom: '0.4rem',
}
const sectionStyle: React.CSSProperties = {
  background: '#fff', border: '1px solid #e5e7eb', borderRadius: '1rem',
  padding: '2rem', marginBottom: '1.5rem',
}

// ─── メインコンポーネント ──────────────────────────────────
export default function EGovPage() {
  const router = useRouter()
  const [step, setStep] = useState<Step>(1)
  const [formType, setFormType] = useState<FormType | null>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [customMap, setCustomMap] = useState<Record<number, CustomData[]>>({})
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>({
    submitDate: new Date().toISOString().slice(0, 10),
    koyoJigyoshoNumber: '',
    shakaiSeiriKigo: '',
    shakaiJigyoshoNumber: '',
  })
  const [savedCompanyInfo, setSavedCompanyInfo] = useState(false)
  const [perEmpData, setPerEmpData] = useState<Record<number, PerEmpData>>({})
  const [searchEmp, setSearchEmp] = useState('')
  const [loading, setLoading] = useState(false)
  const [csvContent, setCsvContent] = useState('')

  // localStorageから事業所番号を復元
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ignis_egov_company')
      if (saved) {
        const parsed = JSON.parse(saved)
        setCompanyInfo(prev => ({
          ...prev,
          koyoJigyoshoNumber: parsed.koyoJigyoshoNumber ?? '',
          shakaiSeiriKigo: parsed.shakaiSeiriKigo ?? '',
          shakaiJigyoshoNumber: parsed.shakaiJigyoshoNumber ?? '',
        }))
      }
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    setLoading(true)
    supabase.from('employees').select('id,last_name,first_name,name,email,gender,join_date,employment_type,department,status')
      .order('id').then(({ data }) => {
        setEmployees(data ?? [])
        setLoading(false)
      })
  }, [])

  // 選択済み従業員のカスタムデータ取得 → perEmpDataも自動補完
  useEffect(() => {
    if (selectedIds.length === 0) return
    supabase.from('employee_custom_data')
      .select('employee_id,field_name,field_value')
      .in('employee_id', selectedIds)
      .then(({ data }) => {
        const map: Record<number, CustomData[]> = {}
        for (const row of data ?? []) {
          if (!map[row.employee_id]) map[row.employee_id] = []
          map[row.employee_id].push({ field_name: row.field_name, field_value: row.field_value })
        }
        setCustomMap(map)
        // 従業員情報から申請フィールドを自動補完（未入力の場合のみ）
        setPerEmpData(prev => {
          const updated = { ...prev }
          for (const empId of selectedIds) {
            const getC = (key: string) => map[empId]?.find(d => d.field_name === key)?.field_value ?? ''
            const existing = prev[empId] ?? {}
            updated[empId] = {
              ...existing,
              // 雇用保険被保険者番号
              hihokensha_number: existing.hihokensha_number || getC('employment_insurance_number') || undefined,
              // 社会保険被保険者整理番号（厚生年金優先、なければ健康保険）
              seiriNumber: existing.seiriNumber || getC('pension_insured_number') || getC('health_insured_number') || undefined,
              // 報酬月額（通貨）
              hoshu_tsuka: existing.hoshu_tsuka || getC('hoshu_getsugaku') || undefined,
            }
          }
          return updated
        })
      })
  }, [selectedIds])

  const selectedEmployees = employees.filter(e => selectedIds.includes(e.id))
  const filteredEmployees = employees.filter(e =>
    e.name?.includes(searchEmp) || e.last_name?.includes(searchEmp) || e.first_name?.includes(searchEmp) ||
    e.department?.includes(searchEmp) || e.email?.includes(searchEmp)
  )

  const updatePerEmp = (empId: number, key: keyof PerEmpData, value: string) => {
    setPerEmpData(prev => ({ ...prev, [empId]: { ...prev[empId], [key]: value } }))
  }

  const goNext = () => {
    if (step === 3) {
      const csv = generateCSV(formType!, selectedEmployees, customMap, companyInfo, perEmpData)
      setCsvContent(csv)
    }
    setStep(s => (s + 1) as Step)
  }

  const downloadCSV = () => {
    const ft = FORM_TYPES.find(f => f.id === formType)!
    const date = companyInfo.submitDate.replace(/-/g, '')
    const filename = `${ft.category}_${ft.label.replace(/\n/g, '').replace(/・/g, '_')}_${date}.csv`
    const bom = '\uFEFF'
    const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename; a.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setStep(1); setFormType(null); setSelectedIds([])
    setPerEmpData({}); setCsvContent(''); setSearchEmp('')
  }

  const isKoyo = formType === 'koyo-shutoku' || formType === 'koyo-soshitsu'
  const isShakai = formType === 'shakai-shutoku' || formType === 'shakai-soshitsu'
  const isShutoku = formType === 'koyo-shutoku' || formType === 'shakai-shutoku'

  // ─ ステップインジケーター ─
  const steps = ['書類選択', '従業員選択', '必要情報入力', 'CSV確認・出力']

  return (
    <div style={{ padding: '3rem', maxWidth: '960px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
        <h1 style={{ fontSize: '2.4rem', fontWeight: 700, color: '#1f2937', margin: 0 }}>電子申請CSV作成</h1>
        <button
          onClick={() => router.push('/dashboard')}
          style={{ padding: '0.8rem 2rem', background: '#e5e7eb', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}
        >
          ← トップページへ戻る
        </button>
      </div>
      <p style={{ fontSize: '1.4rem', color: '#6b7280', marginBottom: '3rem' }}>
        e-Gov電子申請用のCSVファイルを作成します
      </p>

      {/* ステップバー */}
      <div style={{ display: 'flex', alignItems: 'center', marginBottom: '4rem', gap: 0 }}>
        {steps.map((s, i) => {
          const n = i + 1
          const done = step > n
          const active = step === n
          return (
            <div key={n} style={{ display: 'flex', alignItems: 'center', flex: i < steps.length - 1 ? 1 : 'none' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem' }}>
                <div style={{
                  width: '3.2rem', height: '3.2rem', borderRadius: '50%', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', fontSize: '1.4rem', fontWeight: 700,
                  background: done ? '#10b981' : active ? '#667eea' : '#e5e7eb',
                  color: done || active ? 'white' : '#9ca3af',
                }}>
                  {done ? '✓' : n}
                </div>
                <span style={{ fontSize: '1.1rem', color: active ? '#667eea' : done ? '#10b981' : '#9ca3af', fontWeight: active ? 700 : 400, whiteSpace: 'nowrap' }}>{s}</span>
              </div>
              {i < steps.length - 1 && (
                <div style={{ flex: 1, height: '2px', background: done ? '#10b981' : '#e5e7eb', margin: '0 0.5rem', marginBottom: '2rem' }} />
              )}
            </div>
          )
        })}
      </div>

      {/* ─ STEP 1: 書類選択 ─ */}
      {step === 1 && (
        <div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '1.5rem', color: '#374151' }}>申請書類を選択してください</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
            {FORM_TYPES.map(ft => (
              <button
                key={ft.id}
                onClick={() => setFormType(ft.id)}
                style={{
                  padding: '2rem',
                  border: `2px solid ${formType === ft.id ? ft.color : ft.border}`,
                  borderRadius: '1rem',
                  background: formType === ft.id ? ft.bg : '#fff',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s',
                  boxShadow: formType === ft.id ? `0 0 0 3px ${ft.color}33` : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBottom: '0.8rem' }}>
                  <span style={{ fontSize: '2.4rem' }}>{ft.icon}</span>
                  <span style={{ fontSize: '1.2rem', background: ft.bg, color: ft.color, border: `1px solid ${ft.border}`, borderRadius: '0.4rem', padding: '0.2rem 0.6rem', fontWeight: 600 }}>{ft.category}</span>
                </div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937', whiteSpace: 'pre-line', lineHeight: 1.5 }}>{ft.label}</div>
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={() => setStep(2)}
              disabled={!formType}
              style={{
                padding: '1rem 3rem', background: formType ? '#667eea' : '#e5e7eb',
                color: formType ? 'white' : '#9ca3af', border: 'none', borderRadius: '0.8rem',
                fontSize: '1.5rem', fontWeight: 700, cursor: formType ? 'pointer' : 'not-allowed',
              }}
            >
              次へ →
            </button>
          </div>
        </div>
      )}

      {/* ─ STEP 2: 従業員選択 ─ */}
      {step === 2 && (
        <div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '0.5rem', color: '#374151' }}>従業員を選択してください</h2>
          <p style={{ fontSize: '1.3rem', color: '#6b7280', marginBottom: '1.5rem' }}>複数選択可（チェックボックスをクリック）</p>

          {/* 選択中バッジ */}
          {selectedIds.length > 0 && (
            <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              {selectedEmployees.map(e => (
                <span key={e.id} style={{ background: '#eff6ff', color: '#3b82f6', border: '1px solid #bfdbfe', borderRadius: '2rem', padding: '0.3rem 1rem', fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {e.last_name || ''}{e.first_name || ''}
                  <button onClick={() => setSelectedIds(ids => ids.filter(i => i !== e.id))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#93c5fd', fontSize: '1.4rem', padding: 0, lineHeight: 1 }}>×</button>
                </span>
              ))}
            </div>
          )}

          {/* 検索 */}
          <input
            type="text"
            placeholder="氏名・部署・メールで検索..."
            value={searchEmp}
            onChange={e => setSearchEmp(e.target.value)}
            style={{ ...inputStyle, marginBottom: '1rem' }}
          />

          {/* 一覧 */}
          <div style={{ border: '1px solid #e5e7eb', borderRadius: '0.8rem', overflow: 'hidden', marginBottom: '2rem' }}>
            {loading ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#9ca3af' }}>読み込み中...</div>
            ) : filteredEmployees.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#9ca3af' }}>該当する従業員がいません</div>
            ) : (
              filteredEmployees.map((emp, i) => {
                const checked = selectedIds.includes(emp.id)
                return (
                  <div
                    key={emp.id}
                    onClick={() => setSelectedIds(ids => checked ? ids.filter(id => id !== emp.id) : [...ids, emp.id])}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '1.2rem', padding: '1.2rem 1.5rem',
                      cursor: 'pointer', borderBottom: i < filteredEmployees.length - 1 ? '1px solid #f3f4f6' : 'none',
                      background: checked ? '#eff6ff' : 'white',
                      transition: 'background 0.1s',
                    }}
                  >
                    <input type="checkbox" checked={checked} onChange={() => {}} style={{ width: '1.6rem', height: '1.6rem', cursor: 'pointer' }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#1f2937' }}>
                        {emp.last_name || ''} {emp.first_name || ''}
                        {!emp.last_name && <span style={{ color: '#6b7280' }}>{emp.name}</span>}
                      </div>
                      <div style={{ fontSize: '1.2rem', color: '#6b7280' }}>
                        {emp.department} · {emp.employment_type} · 入社: {emp.join_date || '-'}
                      </div>
                    </div>
                    <span style={{
                      fontSize: '1.1rem', padding: '0.2rem 0.7rem', borderRadius: '2rem', fontWeight: 600,
                      background: emp.status === '在籍' ? '#d1fae5' : '#fee2e2',
                      color: emp.status === '在籍' ? '#065f46' : '#b91c1c',
                    }}>{emp.status}</span>
                  </div>
                )
              })
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button onClick={() => setStep(1)} style={{ padding: '1rem 2rem', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', cursor: 'pointer' }}>← 戻る</button>
            <button
              onClick={() => setStep(3)}
              disabled={selectedIds.length === 0}
              style={{
                padding: '1rem 3rem', background: selectedIds.length > 0 ? '#667eea' : '#e5e7eb',
                color: selectedIds.length > 0 ? 'white' : '#9ca3af', border: 'none',
                borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 700,
                cursor: selectedIds.length > 0 ? 'pointer' : 'not-allowed',
              }}
            >
              次へ ({selectedIds.length}名選択中) →
            </button>
          </div>
        </div>
      )}

      {/* ─ STEP 3: 追加情報入力 ─ */}
      {step === 3 && (
        <div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '0.5rem', color: '#374151' }}>必要情報を入力してください</h2>
          <p style={{ fontSize: '1.3rem', color: '#6b7280', marginBottom: '2rem' }}>従業員情報から自動入力できる項目は入力済みです。残りの項目を入力してください。</p>

          {/* 事業所情報 */}
          <div style={sectionStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', paddingBottom: '0.8rem', borderBottom: '1px solid #e5e7eb' }}>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#374151', margin: 0 }}>事業所情報</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                {savedCompanyInfo && (
                  <span style={{ fontSize: '1.2rem', color: '#10b981', fontWeight: 600 }}>✓ 保存済み</span>
                )}
                <button
                  onClick={() => {
                    try {
                      localStorage.setItem('ignis_egov_company', JSON.stringify({
                        koyoJigyoshoNumber: companyInfo.koyoJigyoshoNumber,
                        shakaiSeiriKigo: companyInfo.shakaiSeiriKigo,
                        shakaiJigyoshoNumber: companyInfo.shakaiJigyoshoNumber,
                      }))
                      setSavedCompanyInfo(true)
                      setTimeout(() => setSavedCompanyInfo(false), 3000)
                    } catch { /* ignore */ }
                  }}
                  style={{ padding: '0.5rem 1.2rem', background: '#eff6ff', color: '#3b82f6', border: '1px solid #bfdbfe', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  💾 番号を保存する
                </button>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div>
                <label style={labelStyle}>提出年月日 <span style={{ color: '#ef4444' }}>*</span></label>
                <input type="date" value={companyInfo.submitDate} onChange={e => setCompanyInfo(p => ({ ...p, submitDate: e.target.value }))} style={inputStyle} />
              </div>
              {isKoyo && (
                <div>
                  <label style={labelStyle}>事業所番号（雇用保険） <span style={{ color: '#ef4444' }}>*</span></label>
                  <input type="text" placeholder="例：1234-567890-0" value={companyInfo.koyoJigyoshoNumber} onChange={e => setCompanyInfo(p => ({ ...p, koyoJigyoshoNumber: e.target.value }))} style={inputStyle} />
                </div>
              )}
              {isShakai && (
                <>
                  <div>
                    <label style={labelStyle}>事業所整理記号（健保） <span style={{ color: '#ef4444' }}>*</span></label>
                    <input type="text" placeholder="例：01-ア" value={companyInfo.shakaiSeiriKigo} onChange={e => setCompanyInfo(p => ({ ...p, shakaiSeiriKigo: e.target.value }))} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>事業所番号（厚年） <span style={{ color: '#ef4444' }}>*</span></label>
                    <input type="text" placeholder="例：12345678" value={companyInfo.shakaiJigyoshoNumber} onChange={e => setCompanyInfo(p => ({ ...p, shakaiJigyoshoNumber: e.target.value }))} style={inputStyle} />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 従業員ごとの追加項目 */}
          {selectedEmployees.map(emp => {
            const cd = perEmpData[emp.id] ?? {}
            const getC = (key: string) => customMap[emp.id]?.find(d => d.field_name === key)?.field_value ?? ''
            const lastKana = getC('last_name_kana') || getC('business_last_name_kana') || '未設定'
            const firstKana = getC('first_name_kana') || getC('business_first_name_kana') || '未設定'
            const birthDate = getC('birth_date') || '未設定'
            return (
              <div key={emp.id} style={sectionStyle}>
                <h3 style={{ fontSize: '1.6rem', fontWeight: 700, color: '#374151', marginBottom: '0.3rem' }}>
                  {emp.last_name || ''} {emp.first_name || ''}
                </h3>
                {/* 自動入力済み情報の表示 */}
                <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '1.5rem', paddingBottom: '1rem', borderBottom: '1px solid #e5e7eb' }}>
                  {[
                    { label: '氏名カナ', value: `${lastKana} ${firstKana}` },
                    { label: '生年月日', value: birthDate },
                    { label: '性別', value: emp.gender || '未設定' },
                    { label: '入社日', value: emp.join_date || '未設定' },
                    { label: '雇用形態', value: emp.employment_type || '未設定' },
                  ].map(item => (
                    <div key={item.label} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '0.5rem', padding: '0.5rem 1rem' }}>
                      <div style={{ fontSize: '1.1rem', color: '#9ca3af' }}>{item.label}</div>
                      <div style={{ fontSize: '1.3rem', color: '#374151', fontWeight: 600 }}>{item.value}</div>
                    </div>
                  ))}
                </div>

                {/* 追加入力項目 */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.2rem' }}>
                  {/* 雇用保険共通 */}
                  {isKoyo && (
                    <div>
                      <label style={labelStyle}>
                        被保険者番号
                        {getC('employment_insurance_number') && <span style={{ marginLeft: '0.5rem', fontSize: '1.1rem', background: '#d1fae5', color: '#065f46', borderRadius: '0.3rem', padding: '0.1rem 0.4rem' }}>従業員情報から取得</span>}
                      </label>
                      <input type="text" placeholder="例：1234-567890-1" value={cd.hihokensha_number ?? ''} onChange={e => updatePerEmp(emp.id, 'hihokensha_number', e.target.value)} style={inputStyle} />
                    </div>
                  )}

                  {/* 社会保険共通 */}
                  {isShakai && (
                    <>
                      <div>
                        <label style={labelStyle}>
                          被保険者整理番号
                          {(getC('pension_insured_number') || getC('health_insured_number')) && <span style={{ marginLeft: '0.5rem', fontSize: '1.1rem', background: '#d1fae5', color: '#065f46', borderRadius: '0.3rem', padding: '0.1rem 0.4rem' }}>従業員情報から取得</span>}
                        </label>
                        <input type="text" placeholder="例：001" value={cd.seiriNumber ?? ''} onChange={e => updatePerEmp(emp.id, 'seiriNumber', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>種別</label>
                        <select value={cd.hoken_kind ?? '1'} onChange={e => updatePerEmp(emp.id, 'hoken_kind', e.target.value)} style={inputStyle}>
                          <option value="1">健康保険・厚生年金保険</option>
                          <option value="2">健康保険のみ</option>
                          <option value="3">厚生年金保険のみ</option>
                        </select>
                      </div>
                    </>
                  )}

                  {/* 雇用保険資格取得 追加項目 */}
                  {formType === 'koyo-shutoku' && (
                    <>
                      <div>
                        <label style={labelStyle}>被保険者種別</label>
                        <select value={cd.hihokensha_kind ?? '1'} onChange={e => updatePerEmp(emp.id, 'hihokensha_kind', e.target.value)} style={inputStyle}>
                          <option value="1">一般被保険者</option>
                          <option value="2">短時間労働者（パート）</option>
                          <option value="3">日雇労働被保険者</option>
                        </select>
                      </div>
                      <div>
                        <label style={labelStyle}>職種</label>
                        <input type="text" placeholder="例：事務職" value={cd.shokushu ?? ''} onChange={e => updatePerEmp(emp.id, 'shokushu', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>賃金支払形態</label>
                        <select value={cd.chingin_form ?? '1'} onChange={e => updatePerEmp(emp.id, 'chingin_form', e.target.value)} style={inputStyle}>
                          <option value="1">月給</option>
                          <option value="2">週給</option>
                          <option value="3">日給</option>
                          <option value="4">時給</option>
                        </select>
                      </div>
                      <div>
                        <label style={labelStyle}>賃金額（円）<span style={{ color: '#ef4444' }}>*</span></label>
                        <input type="number" placeholder="例：250000" value={cd.chingin_amount ?? ''} onChange={e => updatePerEmp(emp.id, 'chingin_amount', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>週所定労働時間（時間）</label>
                        <input type="number" placeholder="例：40" value={cd.weekly_hours ?? ''} onChange={e => updatePerEmp(emp.id, 'weekly_hours', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>雇用期間の定め</label>
                        <select value={cd.koyokikan_sadame ?? '2'} onChange={e => updatePerEmp(emp.id, 'koyokikan_sadame', e.target.value)} style={inputStyle}>
                          <option value="2">なし（無期）</option>
                          <option value="1">あり（有期）</option>
                        </select>
                      </div>
                      {cd.koyokikan_sadame === '1' && (
                        <div>
                          <label style={labelStyle}>雇用予定期間</label>
                          <input type="text" placeholder="例：2025/04/01〜2026/03/31" value={cd.koyokikan_period ?? ''} onChange={e => updatePerEmp(emp.id, 'koyokikan_period', e.target.value)} style={inputStyle} />
                        </div>
                      )}
                    </>
                  )}

                  {/* 雇用保険資格喪失 追加項目 */}
                  {formType === 'koyo-soshitsu' && (
                    <>
                      <div>
                        <label style={labelStyle}>離職年月日 <span style={{ color: '#ef4444' }}>*</span></label>
                        <input type="date" value={cd.shikkaku_date ?? ''} onChange={e => updatePerEmp(emp.id, 'shikkaku_date', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>喪失原因 <span style={{ color: '#ef4444' }}>*</span></label>
                        <select value={cd.soshitsu_reason ?? '2'} onChange={e => updatePerEmp(emp.id, 'soshitsu_reason', e.target.value)} style={inputStyle}>
                          <option value="1">離職以外（死亡・適用除外等）</option>
                          <option value="2">事業主都合以外の離職</option>
                          <option value="3">事業主都合による離職</option>
                        </select>
                      </div>
                      <div>
                        <label style={labelStyle}>離職票交付希望</label>
                        <select value={cd.rishokuhyo ?? '1'} onChange={e => updatePerEmp(emp.id, 'rishokuhyo', e.target.value)} style={inputStyle}>
                          <option value="1">希望する</option>
                          <option value="2">希望しない</option>
                        </select>
                      </div>
                    </>
                  )}

                  {/* 社会保険資格取得 追加項目 */}
                  {formType === 'shakai-shutoku' && (
                    <>
                      <div>
                        <label style={labelStyle}>資格取得年月日 <span style={{ color: '#ef4444' }}>*</span></label>
                        <input type="date" value={cd.shutoku_date ?? emp.join_date ?? ''} onChange={e => updatePerEmp(emp.id, 'shutoku_date', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>
                          報酬月額（通貨）円 <span style={{ color: '#ef4444' }}>*</span>
                          {getC('hoshu_getsugaku') && <span style={{ marginLeft: '0.5rem', fontSize: '1.1rem', background: '#d1fae5', color: '#065f46', borderRadius: '0.3rem', padding: '0.1rem 0.4rem' }}>従業員情報から取得</span>}
                        </label>
                        <input type="number" placeholder="例：250000" value={cd.hoshu_tsuka ?? ''} onChange={e => updatePerEmp(emp.id, 'hoshu_tsuka', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>報酬月額（現物）円</label>
                        <input type="number" placeholder="例：0" value={cd.hoshu_genbutsu ?? '0'} onChange={e => updatePerEmp(emp.id, 'hoshu_genbutsu', e.target.value)} style={inputStyle} />
                      </div>
                    </>
                  )}

                  {/* 社会保険資格喪失 追加項目 */}
                  {formType === 'shakai-soshitsu' && (
                    <>
                      <div>
                        <label style={labelStyle}>資格喪失年月日 <span style={{ color: '#ef4444' }}>*</span></label>
                        <input type="date" value={cd.shakai_soshitsu_date ?? ''} onChange={e => updatePerEmp(emp.id, 'shakai_soshitsu_date', e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>喪失原因 <span style={{ color: '#ef4444' }}>*</span></label>
                        <select value={cd.shakai_soshitsu_reason ?? '2'} onChange={e => updatePerEmp(emp.id, 'shakai_soshitsu_reason', e.target.value)} style={inputStyle}>
                          <option value="1">死亡</option>
                          <option value="2">退職・解雇（75歳未満）</option>
                          <option value="3">75歳到達（後期高齢者医療）</option>
                          <option value="4">適用除外</option>
                          <option value="5">その他</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )
          })}

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <button onClick={() => setStep(2)} style={{ padding: '1rem 2rem', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', cursor: 'pointer' }}>← 戻る</button>
            <button onClick={goNext} style={{ padding: '1rem 3rem', background: '#667eea', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>
              CSVを生成する →
            </button>
          </div>
        </div>
      )}

      {/* ─ STEP 4: CSV確認・出力 ─ */}
      {step === 4 && (
        <div>
          <div style={{ background: '#d1fae5', border: '1px solid #6ee7b7', borderRadius: '1rem', padding: '1.5rem 2rem', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <span style={{ fontSize: '2rem' }}>✅</span>
            <div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#065f46' }}>CSVファイルが生成されました</div>
              <div style={{ fontSize: '1.3rem', color: '#047857' }}>{selectedEmployees.length}名分のデータが含まれています</div>
            </div>
          </div>

          {/* CSV プレビュー */}
          <div style={sectionStyle}>
            <h3 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#374151', marginBottom: '1rem' }}>CSVプレビュー</h3>
            <pre style={{
              background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '0.5rem',
              padding: '1.5rem', fontSize: '1.1rem', color: '#334155', overflowX: 'auto',
              maxHeight: '300px', overflowY: 'auto', whiteSpace: 'pre', lineHeight: 1.6,
            }}>
              {csvContent}
            </pre>
          </div>

          {/* 注意事項 */}
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '0.8rem', padding: '1.5rem', marginBottom: '2rem' }}>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#92400e', marginBottom: '0.8rem' }}>⚠️ ご注意</div>
            <ul style={{ fontSize: '1.3rem', color: '#78350f', paddingLeft: '1.5rem', lineHeight: 2 }}>
              <li>このCSVはe-Gov電子申請システムへのインポート用です</li>
              <li>申請前に内容をご確認ください。特に生年月日・報酬月額はご注意ください</li>
              <li>個人番号（マイナンバー）はセキュリティ上このCSVには含まれません。e-Gov上で直接入力してください</li>
              <li>文字コードはUTF-8（BOM付き）で出力されます</li>
            </ul>
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button
              onClick={downloadCSV}
              style={{ padding: '1.2rem 3rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.6rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.8rem' }}
            >
              ⬇️ CSVをダウンロード
            </button>
            <button
              onClick={reset}
              style={{ padding: '1.2rem 2rem', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', cursor: 'pointer' }}
            >
              最初からやり直す
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
