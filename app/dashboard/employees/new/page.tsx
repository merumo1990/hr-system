'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import DepartmentHierarchicalSelector from '@/app/components/DepartmentHierarchicalSelector'
import { ImeInput, ImeTextarea } from '@/app/components/ImeInput'

const FIXED_FIELDS = ['last_name', 'first_name', 'name', 'email', 'department', 'department_code', 'position', 'employment_type', 'location', 'status', 'join_date', 'age', 'gender']

interface FormCategory {
  id: number
  category_name: string
  category_label: string
  description?: string
  order_index: number
}

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  category_id?: number
  field_group?: string
  placeholder?: string
  options?: string
  required: boolean
  order_index: number
  is_active: boolean
}

// ===== 銀行API =====
const fetchBankName = async (bankCode: string): Promise<string> => {
  if (bankCode.length !== 4) return ''
  try {
    const res = await fetch(`https://bank.teraren.com/banks/${bankCode}.json`)
    if (!res.ok) return ''
    const data = await res.json()
    return data.name || ''
  } catch { return '' }
}

const fetchBranchName = async (bankCode: string, branchCode: string): Promise<string> => {
  if (bankCode.length !== 4 || branchCode.length !== 3) return ''
  try {
    const res = await fetch(`https://bank.teraren.com/banks/${bankCode}/branches/${branchCode}.json`)
    if (!res.ok) return ''
    const data = await res.json()
    return data.name || ''
  } catch { return '' }
}

// ===== 郵便番号API =====
const PREF_KANA: Record<string, string> = {
  '北海道':'ホッカイドウ','青森県':'アオモリケン','岩手県':'イワテケン','宮城県':'ミヤギケン',
  '秋田県':'アキタケン','山形県':'ヤマガタケン','福島県':'フクシマケン','茨城県':'イバラキケン',
  '栃木県':'トチギケン','群馬県':'グンマケン','埼玉県':'サイタマケン','千葉県':'チバケン',
  '東京都':'トウキョウト','神奈川県':'カナガワケン','新潟県':'ニイガタケン','富山県':'トヤマケン',
  '石川県':'イシカワケン','福井県':'フクイケン','山梨県':'ヤマナシケン','長野県':'ナガノケン',
  '岐阜県':'ギフケン','静岡県':'シズオカケン','愛知県':'アイチケン','三重県':'ミエケン',
  '滋賀県':'シガケン','京都府':'キョウトフ','大阪府':'オオサカフ','兵庫県':'ヒョウゴケン',
  '奈良県':'ナラケン','和歌山県':'ワカヤマケン','鳥取県':'トットリケン','島根県':'シマネケン',
  '岡山県':'オカヤマケン','広島県':'ヒロシマケン','山口県':'ヤマグチケン','徳島県':'トクシマケン',
  '香川県':'カガワケン','愛媛県':'エヒメケン','高知県':'コウチケン','福岡県':'フクオカケン',
  '佐賀県':'サガケン','長崎県':'ナガサキケン','熊本県':'クマモトケン','大分県':'オオイタケン',
  '宮崎県':'ミヤザキケン','鹿児島県':'カゴシマケン','沖縄県':'オキナワケン',
}
const toKatakana = (str: string): string =>
  str.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))

const fetchAddress = async (postalCode: string): Promise<{ pref: string; city: string; town: string; prefKana: string; cityKana: string; townKana: string } | null> => {
  const code = postalCode.replace('-', '')
  if (code.length !== 7) return null
  try {
    const res = await fetch(`https://geoapi.heartrails.com/api/json?method=searchByPostal&postal=${code}`)
    if (!res.ok) return null
    const data = await res.json()
    if (!data.response?.location || data.response.location.length === 0) return null
    const r = data.response.location[0]
    return {
      pref: r.prefecture || '',
      city: r.city || '',
      town: r.town || '',
      prefKana: PREF_KANA[r.prefecture] || '',
      cityKana: toKatakana(r.city_kana || ''),
      townKana: toKatakana(r.town_kana || ''),
    }
  } catch { return null }
}

const resolveAddressField = (fieldName: string, addr: { pref: string; city: string; town: string; prefKana: string; cityKana: string; townKana: string }): string | null => {
  const n = fieldName.toLowerCase()
  if (n.includes('postal') || n.includes('zip')) return null
  if (n.includes('kana')) return addr.prefKana + addr.cityKana + addr.townKana
  if (n.includes('prefectur') || n.includes('pref')) return addr.pref
  if (n.includes('municipalit') || n.includes('city')) return addr.city
  if (n.includes('street') && !n.includes('mansion') && !n.includes('building') && !n.includes('document') && !n.includes('confirm')) return addr.town
  return null
}

interface Role { id: number; name: string; is_admin_role: boolean }

export default function NewEmployeePage() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [fields, setFields] = useState<FormField[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const fieldsByName = useMemo(() => fields.reduce((acc, f) => { acc[f.field_name] = f; return acc }, {} as Record<string, FormField>), [fields])
  const getFieldOptions = (name: string, defaults: string[]) => { const opts = parseOptions(fieldsByName[name]?.options); return opts.length > 0 ? opts : defaults }
  const getFieldLabel = (name: string, defaultLabel: string) => fieldsByName[name]?.field_label ?? defaultLabel
  const getFieldRequired = (name: string, defaultRequired: boolean) => fieldsByName[name]?.required ?? defaultRequired
  const isFieldActive = (name: string) => name in fieldsByName
  const [activeSection, setActiveSection] = useState('basic')
  const [bankLookupStatus, setBankLookupStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({})
  const [postalLookupStatus, setPostalLookupStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({})
  const [fileObjects, setFileObjects] = useState<Record<string, File>>({})
  const [filePreviews, setFilePreviews] = useState<Record<string, string>>({})
  const [formValues, setFormValues] = useState<Record<string, any>>({
    last_name: '', first_name: '', email: '',
    department: '', department_code: '',
    position: '一般', employment_type: '正社員',
    location: '東京', status: '在籍',
    join_date: new Date().toISOString().split('T')[0],
    role_id: null,
  })

  useEffect(() => { fetchSchema() }, [])

  const fetchSchema = async () => {
    try {
      const [catRes, fieldRes, rolesRes] = await Promise.all([
        supabase.from('form_categories').select('*').eq('is_active', true).order('order_index'),
        supabase.from('form_fields').select('*').eq('is_active', true).order('order_index'),
        supabase.from('roles').select('id, name, is_admin_role').order('is_admin_role').order('id'),
      ])
      setCategories(catRes.data || [])
      setFields((fieldRes.data || []).sort((a, b) => a.order_index - b.order_index))
      setRoles(rolesRes.data || [])
      // デフォルト: 最初の非管理者ロール
      const defaultRole = (rolesRes.data || []).find((r: Role) => !r.is_admin_role)
      if (defaultRole) setFormValues(prev => ({ ...prev, role_id: defaultRole.id }))
    } catch (e) { console.error('スキーマ取得エラー:', e) }
    finally { setLoading(false) }
  }

  const handleChange = (fieldName: string, value: any) =>
    setFormValues(prev => ({ ...prev, [fieldName]: value }))

  // ===== ファイルアップロード =====
  const handleFileChange = (field: FormField, file: File | null) => {
    if (!file) return
    setFileObjects(prev => ({ ...prev, [field.field_name]: file }))
    const reader = new FileReader()
    reader.onload = e => setFilePreviews(prev => ({ ...prev, [field.field_name]: e.target?.result as string }))
    reader.readAsDataURL(file)
  }

  const uploadFile = async (fieldName: string, employeeId: number): Promise<string | null> => {
    const file = fileObjects[fieldName]
    if (!file) return null
    const ext = file.name.split('.').pop()
    const path = `${employeeId}/${fieldName}_${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('employee-documents').upload(path, file)
    if (error) { console.error('アップロードエラー:', error); return null }
    const { data } = supabase.storage.from('employee-documents').getPublicUrl(path)
    return data.publicUrl
  }

  // ===== 郵便番号自動補完 =====
  const handlePostalCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    const code = value.replace('-', '')
    if (code.length !== 7) return
    setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const addr = await fetchAddress(code)
    if (!addr) { setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'error' })); return }
    const catFields = fields.filter(f => f.category_id === field.category_id && f.field_name !== field.field_name)
    for (const f of catFields) {
      const val = resolveAddressField(f.field_name, addr)
      if (val !== null) handleChange(f.field_name, val)
    }
    setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'ok' }))
  }

  // ===== 銀行コード自動補完 =====
  const handleBankCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    if (value.length !== 4) return
    const sibs = fields.filter(f => f.category_id === field.category_id && f.field_type === 'text' && f.field_name !== field.field_name)
    if (!sibs.length) return
    setBankLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const name = await fetchBankName(value)
    if (name) { handleChange(sibs[0].field_name, name); setBankLookupStatus(p => ({ ...p, [field.field_name]: 'ok' })) }
    else setBankLookupStatus(p => ({ ...p, [field.field_name]: 'error' }))
  }

  // ===== 支店コード自動補完 =====
  const handleBranchCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    if (value.length !== 3) return
    const bankCodeField = fields.find(f => f.category_id === field.category_id && f.field_type === 'bank_code')
    const bankCode = bankCodeField ? (formValues[bankCodeField.field_name] || '') : ''
    const sibs = fields.filter(f => f.category_id === field.category_id && f.field_type === 'text' && f.field_name !== field.field_name)
    const branchNameField = sibs.find(f => f.field_name.toLowerCase().includes('branch')) || (sibs.length >= 2 ? sibs[1] : sibs[0])
    if (!branchNameField) return
    setBankLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const name = await fetchBranchName(bankCode, value)
    if (name) { handleChange(branchNameField.field_name, name); setBankLookupStatus(p => ({ ...p, [field.field_name]: 'ok' })) }
    else setBankLookupStatus(p => ({ ...p, [field.field_name]: 'error' }))
  }

  const handleSubmit = async () => {
    if (!formValues.last_name || !formValues.first_name) { alert('姓と名を入力してください'); return }
    if (!formValues.email) { alert('メールアドレスを入力してください'); return }
    for (const f of fields) {
      if (f.required && !FIXED_FIELDS.includes(f.field_name) && f.field_type !== 'file' && !formValues[f.field_name]) {
        alert(`「${f.field_label}」は必須項目です`); return
      }
    }
    try {
      setSaving(true)
      const { data: empData, error: empError } = await supabase.from('employees').insert([{
        last_name: formValues.last_name, first_name: formValues.first_name,
        name: `${formValues.last_name} ${formValues.first_name}`,
        email: formValues.email, department: formValues.department || '',
        department_code: formValues.department_code || '',
        position: formValues.position || '一般',
        employment_type: formValues.employment_type || '正社員',
        location: formValues.location || '東京', status: formValues.status || '在籍',
        join_date: formValues.join_date || '',
        age: formValues.age ? parseInt(formValues.age) : null,
        gender: formValues.gender || null,
        role_id: formValues.role_id || null,
        is_admin: roles.find(r => r.id === formValues.role_id)?.is_admin_role || false,
      }]).select().single()
      if (empError) throw empError

      // ファイルをアップロードしてURLをformValuesに追加
      const fileFields = fields.filter(f => f.field_type === 'file' && fileObjects[f.field_name])
      for (const f of fileFields) {
        const url = await uploadFile(f.field_name, empData.id)
        if (url) formValues[f.field_name] = url
      }

      const customFields = fields.filter(f => !FIXED_FIELDS.includes(f.field_name))
      if (customFields.length > 0 && empData) {
        const rows = customFields
          .filter(f => formValues[f.field_name] !== undefined && formValues[f.field_name] !== '')
          .map(f => ({ employee_id: empData.id, field_name: f.field_name, field_value: String(formValues[f.field_name]) }))
        if (rows.length > 0) { const { error } = await supabase.from('employee_custom_data').insert(rows); if (error) throw error }
      }
      alert('従業員を追加しました')
      router.push('/dashboard/employees')
    } catch (e) { console.error('追加エラー:', e); alert('従業員の追加に失敗しました') }
    finally { setSaving(false) }
  }

  const scrollTo = (id: string) => {
    setActiveSection(id)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const parseOptions = (options?: any): string[] => {
    if (!options) return []
    if (Array.isArray(options)) return options
    try { return JSON.parse(options) } catch { return options.split(',').map((s: string) => s.trim()).filter(Boolean) }
  }

  const renderFieldInput = (field: FormField) => {
    if (FIXED_FIELDS.includes(field.field_name)) return null
    const val = formValues[field.field_name] ?? ''
    const bankStatus = bankLookupStatus[field.field_name]
    const postalStatus = postalLookupStatus[field.field_name]
    const preview = filePreviews[field.field_name]
    const fileObj = fileObjects[field.field_name]

    switch (field.field_type) {
      case 'file':
        return (
          <div>
            <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', border: '2px dashed #d1d5db', borderRadius: '1rem', padding: '2rem', cursor: 'pointer', background: preview ? '#f0fdf4' : '#fafafa', transition: 'all 0.2s' }}>
              <input type="file" accept="image/*,.pdf" onChange={e => handleFileChange(field, e.target.files?.[0] || null)} style={{ display: 'none' }} />
              {preview ? (
                <div style={{ textAlign: 'center' }}>
                  {fileObj?.type.startsWith('image/') ? (
                    <img src={preview} alt="プレビュー" style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '0.8rem', marginBottom: '0.8rem', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>📄</div>
                  )}
                  <p style={{ fontSize: '1.3rem', color: '#10b981', fontWeight: 'bold' }}>✓ {fileObj?.name}</p>
                  <p style={{ fontSize: '1.2rem', color: '#6b7280' }}>クリックして変更</p>
                </div>
              ) : (
                <>
                  <span style={{ fontSize: '3rem' }}>📎</span>
                  <span style={{ fontSize: '1.4rem', color: '#6b7280', fontWeight: 'bold' }}>クリックしてファイルを選択</span>
                  <span style={{ fontSize: '1.2rem', color: '#9ca3af' }}>画像・PDF対応</span>
                </>
              )}
            </label>
          </div>
        )
      case 'postal_code':
        return (
          <div style={{ position: 'relative' }}>
            <input type="text" value={val} maxLength={8} onChange={e => handlePostalCodeChange(field, e.target.value)} style={{ ...inputStyle, paddingRight: '3.5rem' }} placeholder="例: 1000001" />
            {postalStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}
            {postalStatus === 'ok'      && <span style={badgeStyle('#10b981')}>✓ 取得</span>}
            {postalStatus === 'error'   && <span style={badgeStyle('#ef4444')}>未発見</span>}
          </div>
        )
      case 'bank_code':
        return (
          <div style={{ position: 'relative' }}>
            <input type="text" value={val} maxLength={4} onChange={e => handleBankCodeChange(field, e.target.value)} style={{ ...inputStyle, paddingRight: '3.5rem' }} placeholder="例: 0001" />
            {bankStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}
            {bankStatus === 'ok'      && <span style={badgeStyle('#10b981')}>✓ 取得</span>}
            {bankStatus === 'error'   && <span style={badgeStyle('#ef4444')}>未発見</span>}
          </div>
        )
      case 'branch_code':
        return (
          <div style={{ position: 'relative' }}>
            <input type="text" value={val} maxLength={3} onChange={e => handleBranchCodeChange(field, e.target.value)} style={{ ...inputStyle, paddingRight: '3.5rem' }} placeholder="例: 001" />
            {bankStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}
            {bankStatus === 'ok'      && <span style={badgeStyle('#10b981')}>✓ 取得</span>}
            {bankStatus === 'error'   && <span style={badgeStyle('#ef4444')}>未発見</span>}
          </div>
        )
      case 'select': {
        const opts = parseOptions(field.options)
        return (
          <select value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle}>
            <option value="">選択してください</option>
            {opts.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        )
      }
      case 'date':
        return <input type="date" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} />
      case 'number':
        return <input type="number" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} />
      case 'textarea':
        return <ImeTextarea value={val} onChange={v => handleChange(field.field_name, v)} style={{ ...inputStyle, minHeight: '100px', resize: 'vertical' }} />
      case 'checkbox':
        return (
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={!!val} onChange={e => handleChange(field.field_name, e.target.checked)} style={{ width: '18px', height: '18px' }} />
            <span style={{ fontSize: '1.4rem' }}>{field.field_label}</span>
          </label>
        )
      default:
        return <ImeInput type="text" value={val} onChange={v => handleChange(field.field_name, v)} style={inputStyle} />
    }
  }

  const navSections = [
    { id: 'basic', label: '基本情報' },
    { id: 'job', label: '職務情報' },
    ...categories.map(c => ({ id: `cat-${c.id}`, label: c.category_label })),
    { id: 'permission', label: '権限設定' },
  ]

  if (loading) return <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}><div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div></div>

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <div style={{ width: '300px', background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '2rem 1rem', position: 'sticky', top: 0, height: '100vh', overflowY: 'auto', flexShrink: 0 }}>
        <div style={{ marginBottom: '2.5rem', paddingBottom: '2rem', borderBottom: '2px solid rgba(255,255,255,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
          <img src="/ignis-logo.svg" alt="IGNIS" style={{ width: '44px', height: '55px', filter: 'drop-shadow(0 0 8px rgba(249,115,22,0.6))' }} />
          <div style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '0.2em' }}>IGNIS</div>
          <div style={{ fontSize: '0.9rem', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>HR SYSTEM</div>
        </div>
        <p style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.6)', marginBottom: '0.8rem', paddingLeft: '0.5rem' }}>セクション</p>
        {navSections.map(s => (
          <button key={s.id} onClick={() => scrollTo(s.id)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '1rem 1.5rem', marginBottom: '0.5rem', borderRadius: '1rem', border: 'none', background: activeSection === s.id ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)', color: 'white', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>
            {s.label}
          </button>
        ))}
      </div>

      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>従業員を追加</h1>
          <Link href="/dashboard/employees" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 一覧に戻る</Link>
        </div>

        <section id="basic" style={sectionStyle}>
          <h2 style={sectionTitleStyle}>基本情報</h2>
          <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={{ flex: 1 }}><FormField label="姓" required><ImeInput type="text" value={formValues.last_name} onChange={v => handleChange('last_name', v)} style={inputStyle} placeholder="山田" /></FormField></div>
            <div style={{ flex: 1 }}><FormField label="名" required><ImeInput type="text" value={formValues.first_name} onChange={v => handleChange('first_name', v)} style={inputStyle} placeholder="太郎" /></FormField></div>
          </div>
          <FormField label="メールアドレス" required>
            <input type="email" value={formValues.email} onChange={e => handleChange('email', e.target.value)} style={inputStyle} placeholder="yamada@example.com" />
          </FormField>
        </section>

        <section id="job" style={sectionStyle}>
          <h2 style={sectionTitleStyle}>職務情報</h2>
          {isFieldActive('department') && (
            <div style={{ marginBottom: '1.5rem' }}>
              <FormField label={getFieldLabel('department', '部署')} required={getFieldRequired('department', false)}>
                <DepartmentHierarchicalSelector value={formValues.department_code || ''} onChange={(code, fullName) => setFormValues(prev => ({ ...prev, department_code: code, department: fullName }))} />
              </FormField>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
            {isFieldActive('position') && (
              <FormField label={getFieldLabel('position', '役職')} required={getFieldRequired('position', true)}>
                <select value={formValues.position} onChange={e => handleChange('position', e.target.value)} style={inputStyle}>
                  {getFieldOptions('position', ['部長', '課長', '主任', '一般']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </FormField>
            )}
            {isFieldActive('employment_type') && (
              <FormField label={getFieldLabel('employment_type', '雇用形態')} required={getFieldRequired('employment_type', true)}>
                <select value={formValues.employment_type} onChange={e => handleChange('employment_type', e.target.value)} style={inputStyle}>
                  {getFieldOptions('employment_type', ['正社員', '契約社員', 'パート', 'アルバイト']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </FormField>
            )}
            {isFieldActive('location') && (
              <FormField label={getFieldLabel('location', '勤務地')} required={getFieldRequired('location', true)}>
                <select value={formValues.location} onChange={e => handleChange('location', e.target.value)} style={inputStyle}>
                  {getFieldOptions('location', ['東京', '大阪', '名古屋', '福岡']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </FormField>
            )}
            {isFieldActive('status') && (
              <FormField label={getFieldLabel('status', 'ステータス')} required={getFieldRequired('status', true)}>
                <select value={formValues.status} onChange={e => handleChange('status', e.target.value)} style={inputStyle}>
                  {getFieldOptions('status', ['在籍', '休職', '退職']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </FormField>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
            {isFieldActive('join_date') && (
              <FormField label={getFieldLabel('join_date', '入社日')} required={getFieldRequired('join_date', true)}>
                <input type="date" value={formValues.join_date} onChange={e => handleChange('join_date', e.target.value)} style={inputStyle} />
              </FormField>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
            {isFieldActive('age') && (
              <FormField label={getFieldLabel('age', '年齢')} required={getFieldRequired('age', false)}>
                <input type="number" value={formValues.age || ''} onChange={e => handleChange('age', e.target.value)} style={inputStyle} min="18" max="100" />
              </FormField>
            )}
            {isFieldActive('gender') && (
              <FormField label={getFieldLabel('gender', '性別')} required={getFieldRequired('gender', false)}>
                <select value={formValues.gender || ''} onChange={e => handleChange('gender', e.target.value)} style={inputStyle}>
                  <option value="">選択してください</option>
                  {getFieldOptions('gender', ['男性', '女性', 'その他']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </FormField>
            )}
          </div>
        </section>

        {categories.map(category => {
          const catFields = fields.filter(f => f.category_id === category.id && !FIXED_FIELDS.includes(f.field_name))
          if (!catFields.length) return null
          const grouped = catFields.reduce((acc, f) => {
            const g = f.field_group || ''
            if (!acc[g]) acc[g] = []
             acc[g].push(f)
             return acc
            }, {} as Record<string, FormField[]>)
            Object.keys(grouped).forEach(g => {
             grouped[g].sort((a, b) => a.order_index - b.order_index)
            })
          return (
            <section key={category.id} id={`cat-${category.id}`} style={sectionStyle}>
              <h2 style={sectionTitleStyle}>{category.category_label}</h2>
              {category.description && <p style={{ fontSize: '1.4rem', color: '#666', marginBottom: '1.5rem' }}>{category.description}</p>}
              {Object.entries(grouped).map(([group, groupFields]) => (
                <div key={group} style={{ marginBottom: '2rem' }}>
                  {group && <h3 style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#667eea', marginBottom: '1.2rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e5e7eb' }}>📁 {group}</h3>}
                  <div style={{ display: 'grid', gridTemplateColumns: groupFields.some(f => f.field_type === 'textarea' || f.field_type === 'file') ? '1fr' : '1fr 1fr', gap: '1.5rem' }}>
                    {groupFields.map(field => {
                      const input = renderFieldInput(field)
                      if (!input) return null
                      return <FormField key={field.id} label={field.field_label} required={field.required}>{input}</FormField>
                    })}
                  </div>
                </div>
              ))}
            </section>
          )
        })}

        <section id="permission" style={sectionStyle}>
          <h2 style={sectionTitleStyle}>権限設定</h2>
          {roles.length === 0 ? (
            <p style={{ fontSize: '1.4rem', color: '#999' }}>ロールを読み込み中...</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(roles.length, 3)}, 1fr)`, gap: '1.5rem' }}>
              {roles.map(role => {
                const c = !role.is_admin_role
                  ? { color: '#10b981', bg: '#f0fdf4', border: '#6ee7b7', icon: '👤' }
                  : role.name.includes('全権')
                    ? { color: '#f59e0b', bg: '#fffbeb', border: '#fcd34d', icon: '👑' }
                    : { color: '#667eea', bg: '#f0f0ff', border: '#a5b4fc', icon: '🔑' }
                const selected = formValues.role_id === role.id
                return (
                  <button key={role.id} type="button"
                    onClick={() => setFormValues(prev => ({ ...prev, role_id: role.id }))}
                    style={{ padding: '2rem', borderRadius: '1.2rem', border: `2px solid ${selected ? c.color : '#e5e7eb'}`, background: selected ? c.bg : 'white', cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s', boxShadow: selected ? `0 0 0 3px ${c.border}` : 'none' }}>
                    <div style={{ fontSize: '2.4rem', marginBottom: '0.8rem' }}>{c.icon}</div>
                    <div style={{ fontSize: '1.7rem', fontWeight: 700, color: selected ? c.color : '#374151', marginBottom: '0.5rem' }}>{role.name}</div>
                    <div style={{ fontSize: '1.3rem', color: '#6b7280', lineHeight: 1.5 }}>
                      {role.is_admin_role ? '管理画面へのアクセス可能' : '自分の情報閲覧・申請のみ可能'}
                    </div>
                    {selected && <div style={{ marginTop: '1rem', fontSize: '1.2rem', fontWeight: 700, color: c.color }}>✓ 選択中</div>}
                  </button>
                )
              })}
            </div>
          )}
        </section>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', paddingBottom: '4rem' }}>
          <button onClick={handleSubmit} disabled={saving} style={{ flex: 1, padding: '1.5rem', background: saving ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}>
            {saving ? '保存中...' : '✅ 従業員を追加'}
          </button>
          <Link href="/dashboard/employees" style={{ flex: 1, padding: '1.5rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 'bold', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>キャンセル</Link>
        </div>
      </div>
    </div>
  )
}

function FormField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#333', marginBottom: '0.5rem' }}>
        {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
      </label>
      {children}
    </div>
  )
}

const badgeStyle = (color: string): React.CSSProperties => ({
  position: 'absolute', right: '0.8rem', top: '50%', transform: 'translateY(-50%)',
  background: color, color: 'white', fontSize: '1.1rem', fontWeight: 'bold',
  padding: '0.2rem 0.6rem', borderRadius: '0.4rem', whiteSpace: 'nowrap',
})
const sectionStyle: React.CSSProperties = { background: 'white', padding: '2.5rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }
const sectionTitleStyle: React.CSSProperties = { fontSize: '2rem', fontWeight: 'bold', color: '#333', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none', boxSizing: 'border-box' }