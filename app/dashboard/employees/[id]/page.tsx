'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'

// ステータス正規化: 在籍・休職・退職 の3値に統一
const normalizeStatus = (s: string | null | undefined): string => {
  if (!s) return '在籍'
  if (['active', '在職', '在職中'].includes(s)) return '在籍'
  if (['在籍', '休職', '退職'].includes(s)) return s
  return '在籍'
}

interface Employee {
  id: number
  name: string
  last_name?: string
  first_name?: string
  email: string
  department: string
  position: string
  employment_type: string
  location: string
  age?: number
  gender?: string
  status: string
  join_date: string
}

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
  required: boolean
  order_index: number
  is_active: boolean
}

interface CustomData {
  field_name: string
  field_value: string
}

interface EmployeeFile {
  id: number
  field_name: string
  file_name: string
  file_url: string
  uploaded_at: string
}

interface ChangeLog {
  id: string
  field_name: string
  field_label?: string
  before_value?: string
  after_value?: string
  changed_by_name?: string
  changed_at: string
}

interface FamilyMember {
  id: number
  employee_id: number
  relationship: string
  last_name?: string
  first_name?: string
  name?: string
  birth_date?: string
  gender?: string
  occupation?: string
  residence?: string
  social_insurance_status?: string
  social_insurance_end_date?: string
  tax_status?: string
  tax_end_date?: string
  social_insurance_deletion_reason?: string
  deletion_reason?: string
  my_number_status: string
}

const toWareki = (dateStr: string): string => {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate()
  let era = '', base = 0
  if (y >= 2019 && (y > 2019 || m > 4)) { era = '令和'; base = 2018 }
  else if (y >= 1989 && (y > 1989 || m > 1 || (m === 1 && day >= 8))) { era = '平成'; base = 1988 }
  else if (y >= 1926) { era = '昭和'; base = 1925 }
  else { era = '大正'; base = 1911 }
  const n = y - base
  return `${era}${n === 1 ? '元' : n}年${m}月${day}日`
}

const FIXED_FIELD_NAMES = ['last_name', 'first_name', 'name', 'email', 'department', 'department_code', 'position', 'employment_type', 'location', 'status', 'join_date', 'age', 'gender']

const calcTenure = (joinDate: string): string => {
  if (!joinDate) return '-'
  const join = new Date(joinDate)
  const now = new Date()
  const months = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth())
  if (months < 0) return '-'
  const y = Math.floor(months / 12), m = months % 12
  return y > 0 ? (m > 0 ? `${y}年${m}か月` : `${y}年`) : `${m}か月`
}

const formatDate = (dateStr: string, mode: 'seireki' | 'wareki'): string => {
  if (!dateStr || dateStr === '-') return '-'
  if (mode === 'wareki') return toWareki(dateStr)
  const d = new Date(dateStr)
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

export default function EmployeeDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [fields, setFields] = useState<FormField[]>([])
  const [customData, setCustomData] = useState<CustomData[]>([])
  const [files, setFiles] = useState<EmployeeFile[]>([])
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [activeTab, setActiveTab] = useState<'info' | 'family'>('info')
  const [activeSection, setActiveSection] = useState<string>('status')
  const [dateMode, setDateMode] = useState<'seireki' | 'wareki'>('seireki')
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({})

  const [showFamilyDeleteConfirm, setShowFamilyDeleteConfirm] = useState<number | null>(null)
  const [changeLogs, setChangeLogs] = useState<ChangeLog[]>([])

  useEffect(() => { if (params.id) fetchAllData() }, [params.id])

  useEffect(() => {
    const handleScroll = () => {
      const offsets = Object.entries(sectionRefs.current)
        .filter(([, el]) => el)
        .map(([key, el]) => ({ key, top: el!.getBoundingClientRect().top }))
        .filter(({ top }) => top <= 120)
      if (offsets.length > 0) setActiveSection(offsets[offsets.length - 1].key)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [categories])

  const scrollToSection = (key: string) => {
    sectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const fetchAllData = async () => {
    try {
      setLoading(true)
      await Promise.all([fetchEmployee(), fetchCategories(), fetchFields(), fetchCustomData(), fetchFiles(), fetchFamilyMembers(), fetchChangeLogs()])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const fetchChangeLogs = async () => {
    const { data } = await supabase.from('employee_change_logs').select('*').eq('employee_id', params.id).order('changed_at', { ascending: false })
    setChangeLogs(data || [])
  }

  const fetchEmployee = async () => {
    const { data, error } = await supabase.from('employees').select('*').eq('id', params.id).single()
    if (error) throw error
    if (data) setEmployee({ ...data, name: data.last_name && data.first_name ? `${data.last_name} ${data.first_name}` : data.name || '' })
  }

  const fetchCategories = async () => {
    const { data } = await supabase.from('form_categories').select('*').eq('is_active', true).order('order_index')
    setCategories(data || [])
  }

  const fetchFields = async () => {
    const { data } = await supabase.from('form_fields').select('*').eq('is_active', true).order('order_index')
    setFields(data || [])
  }

  const fetchCustomData = async () => {
    const { data } = await supabase.from('employee_custom_data').select('field_name, field_value').eq('employee_id', params.id)
    setCustomData(data || [])
  }

  const fetchFiles = async () => {
    const { data } = await supabase.from('employee_files').select('*').eq('employee_id', params.id)
    setFiles(data || [])
  }

  const fetchFamilyMembers = async () => {
    const { data } = await supabase.from('family_members').select('*').eq('employee_id', params.id).order('id')
    setFamilyMembers(data || [])
  }

  const handleDelete = async () => {
    if (!employee) return
    try {
      await supabase.from('employees').delete().eq('id', employee.id)
      alert('従業員を削除しました')
      router.push('/dashboard/employees')
    } catch (e) { console.error(e); alert('削除に失敗しました') }
  }

  const getFieldValue = (fieldName: string): string => {
    if (employee && fieldName in employee) {
      const v = (employee as any)[fieldName]
      if ((fieldName === 'join_date' || fieldName.includes('date')) && v) return formatDate(v, dateMode)
      return v || '-'
    }
    return customData.find(d => d.field_name === fieldName)?.field_value || '-'
  }

  const getFile = (fieldName: string) => files.find(f => f.field_name === fieldName)

  const handleDeleteFamily = async (id: number) => {
    try {
      await supabase.from('family_members').delete().eq('id', id)
      await fetchFamilyMembers()
      setShowFamilyDeleteConfirm(null)
    } catch (e) { console.error(e); alert('削除に失敗しました') }
  }

  const getFamilyName = (fam: FamilyMember) =>
    fam.last_name && fam.first_name ? `${fam.last_name} ${fam.first_name}` : fam.name || ''

  // 緊急連絡先データの有無確認
  const EMERGENCY_FIELDS = ['emergency_last_name', 'emergency_first_name', 'emergency_phone', 'emergency_relationship', 'emergency_postal_code', 'emergency_prefecture', 'emergency_city', 'emergency_street', 'emergency_building']
  const hasEmergencyContact = EMERGENCY_FIELDS.some(fn => customData.find(d => d.field_name === fn)?.field_value)

  // 編集ページと同じ基準：アクティブなフィールドがあるカテゴリを表示
  const categoriesWithFields = categories.filter(cat => fields.some(f => f.category_id === cat.id))

  const FIXED_SECTION_LABELS = new Set(['基本情報', '職務情報'])
  const navItems = [
    { key: 'status', label: 'ステータス' },
    { key: 'basic', label: '基本情報' },
    { key: 'job', label: '職務情報' },
    ...categories
      .filter(c => !FIXED_SECTION_LABELS.has(c.category_label))
      .flatMap(c => {
        const catFields = fields.filter(f => f.category_id === c.id).filter(f => !FIXED_FIELD_NAMES.includes(f.field_name))
        if (!catFields.length) return []
        const hasCommute = catFields.some(f => (f.field_group || '').includes('通勤'))
        const hasNonCommute = catFields.some(f => !(f.field_group || '').includes('通勤'))
        const result: { key: string; label: string }[] = []
        if (hasNonCommute || !hasCommute) result.push({ key: `cat-${c.id}`, label: c.category_label })
        if (hasCommute) result.push({ key: `commute-${c.id}`, label: '通勤情報' })
        return result
      }),
  ]

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
    </div>
  )

  if (!employee) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '2rem' }}>
      <div style={{ fontSize: '2rem', color: '#666' }}>従業員が見つかりませんでした</div>
      <Link href="/dashboard/employees" style={{ padding: '1rem 2rem', background: '#667eea', color: 'white', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.6rem', fontWeight: 'bold' }}>← 従業員一覧に戻る</Link>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />

      <div style={{ flex: 1, padding: '3rem', paddingRight: '2rem' }}>
        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.3rem' }}>従業員詳細</div>
            <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>{employee.name}</h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <div style={{ display: 'flex', border: '2px solid #d1d5db', borderRadius: '0.8rem', overflow: 'hidden' }}>
              <button onClick={() => setDateMode('seireki')} style={{ padding: '0.8rem 1.4rem', background: dateMode === 'seireki' ? '#667eea' : 'white', color: dateMode === 'seireki' ? 'white' : '#555', border: 'none', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>西暦</button>
              <button onClick={() => setDateMode('wareki')} style={{ padding: '0.8rem 1.4rem', background: dateMode === 'wareki' ? '#667eea' : 'white', color: dateMode === 'wareki' ? 'white' : '#555', border: 'none', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>和暦</button>
            </div>
            <button onClick={() => router.push(`/dashboard/employees/${employee.id}/edit`)} style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>✏️ 編集</button>
            <button onClick={() => setShowDeleteConfirm(true)} style={{ padding: '1rem 2rem', background: '#fee2e2', color: '#ef4444', border: '2px solid #fca5a5', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>🗑️ 削除</button>
            <Link href="/dashboard/employees" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 一覧へ</Link>
          </div>
        </div>

        {/* タブ切替 */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', background: 'white', padding: '0.8rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', width: 'fit-content' }}>
          {[
            { key: 'info', label: '従業員情報' },
            { key: 'family', label: `家族情報 ${familyMembers.length > 0 ? `(${familyMembers.length})` : ''}` },
          ].map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key as any)}
              style={{ padding: '1rem 2.5rem', background: activeTab === tab.key ? 'linear-gradient(135deg, #374151 0%, #1f2937 100%)' : 'transparent', color: activeTab === tab.key ? 'white' : '#666', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===== 基本情報タブ ===== */}
        {activeTab === 'info' && (
          <>
            <div ref={el => { sectionRefs.current['status'] = el }}
              style={{ background: normalizeStatus(employee.status) === '在籍' ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : normalizeStatus(employee.status) === '休職' ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
              <div style={{ fontSize: '1.4rem', opacity: 0.9, marginBottom: '0.3rem' }}>現在のステータス</div>
              <div style={{ fontSize: '2.8rem', fontWeight: 'bold' }}>{normalizeStatus(employee.status)}</div>
              <div style={{ fontSize: '1.4rem', opacity: 0.85, marginTop: '0.5rem' }}>
                {employee.department} ／ {employee.position} ／ 入社日: {formatDate(employee.join_date, dateMode)}
              </div>
            </div>

            {/* 基本情報セクション */}
            <div ref={el => { sectionRefs.current['basic'] = el }}
              style={{ background: 'white', padding: '3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', marginBottom: '2rem', color: '#333', paddingBottom: '1rem', borderBottom: '2px solid #f3f4f6' }}>基本情報</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <InfoItem label="姓" value={employee.last_name || '-'} fieldName="last_name" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="名" value={employee.first_name || '-'} fieldName="first_name" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="姓（ヨミガナ）" value={customData.find(d => d.field_name === 'last_name_kana')?.field_value || '-'} fieldName="last_name_kana" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="名（ヨミガナ）" value={customData.find(d => d.field_name === 'first_name_kana')?.field_value || '-'} fieldName="first_name_kana" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="ビジネスネーム（姓）" value={customData.find(d => d.field_name === 'business_last_name')?.field_value || '-'} fieldName="business_last_name" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="ビジネスネーム（名）" value={customData.find(d => d.field_name === 'business_first_name')?.field_value || '-'} fieldName="business_first_name" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="ビジネスネーム（姓）ヨミガナ" value={customData.find(d => d.field_name === 'business_last_name_kana')?.field_value || '-'} fieldName="business_last_name_kana" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="ビジネスネーム（名）ヨミガナ" value={customData.find(d => d.field_name === 'business_first_name_kana')?.field_value || '-'} fieldName="business_first_name_kana" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="社員番号" value={customData.find(d => d.field_name === 'employee_number')?.field_value || '-'} fieldName="employee_number" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="メールアドレス" value={employee.email || '-'} fieldName="email" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="生年月日" value={customData.find(d => d.field_name === 'birth_date')?.field_value || '-'} fieldName="birth_date" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="年齢" value={employee.age ? `${employee.age}歳` : '-'} fieldName="age" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="性別" value={employee.gender || '-'} fieldName="gender" changeLogs={changeLogs} employeeId={String(employee.id)} />
              </div>
            </div>

            {/* 職務情報セクション */}
            <div ref={el => { sectionRefs.current['job'] = el }}
              style={{ background: 'white', padding: '3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', marginBottom: '2rem', color: '#333', paddingBottom: '1rem', borderBottom: '2px solid #f3f4f6' }}>職務情報</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <InfoItem label="部署" value={employee.department || '-'} fieldName="department" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="役職" value={employee.position || '-'} fieldName="position" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="雇用形態" value={employee.employment_type || '-'} fieldName="employment_type" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="勤務地" value={employee.location || '-'} fieldName="location" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="在籍状況" value={normalizeStatus(employee.status)} fieldName="status" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="入社日" value={formatDate(employee.join_date, dateMode)} fieldName="join_date" changeLogs={changeLogs} employeeId={String(employee.id)} />
                <InfoItem label="勤続年数" value={calcTenure(employee.join_date)} />
              </div>
            </div>

            {categories.filter(c => !FIXED_SECTION_LABELS.has(c.category_label)).flatMap(category => {
              if (category.category_label === '緊急連絡先') {
                return [
                  <div key="emergency" ref={el => { sectionRefs.current['emergency'] = el }}
                    style={{ background: 'white', padding: '3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }}>
                    <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', marginBottom: '2rem', color: '#333', paddingBottom: '1rem', borderBottom: '2px solid #f3f4f6' }}>緊急連絡先</h2>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                      <InfoItem label="姓" value={getFieldValue('emergency_last_name')} fieldName="emergency_last_name" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="名" value={getFieldValue('emergency_first_name')} fieldName="emergency_first_name" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="続柄" value={getFieldValue('emergency_relationship')} fieldName="emergency_relationship" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="電話番号" value={getFieldValue('emergency_phone')} fieldName="emergency_phone" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="郵便番号" value={getFieldValue('emergency_postal_code')} fieldName="emergency_postal_code" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="都道府県" value={getFieldValue('emergency_prefecture')} fieldName="emergency_prefecture" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="市区町村" value={getFieldValue('emergency_city')} fieldName="emergency_city" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="番地" value={getFieldValue('emergency_street')} fieldName="emergency_street" changeLogs={changeLogs} employeeId={String(employee.id)} />
                      <InfoItem label="建物名" value={getFieldValue('emergency_building')} fieldName="emergency_building" changeLogs={changeLogs} employeeId={String(employee.id)} />
                    </div>
                  </div>
                ]
              }
              const catFields = fields.filter(f => f.category_id === category.id).filter(f => !FIXED_FIELD_NAMES.includes(f.field_name))
              if (catFields.length === 0) return []
              const grouped = catFields.reduce((acc, f) => {
                const g = f.field_group || '未分類'
                if (!acc[g]) acc[g] = []
                acc[g].push(f)
                return acc
              }, {} as Record<string, FormField[]>)
              const regularEntries = Object.entries(grouped).filter(([g]) => !g.includes('通勤'))
              const commuteEntries = Object.entries(grouped).filter(([g]) => g.includes('通勤'))
              const renderGroupContent = (entries: [string, FormField[]][]) => entries.map(([group, groupFields]) => (
                <div key={group} style={{ marginBottom: '2.5rem' }}>
                  {group !== '未分類' && !group.includes('通勤') && (
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#667eea', marginBottom: '1.5rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e5e7eb' }}>{group}</h3>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    {groupFields.map(field => {
                      if (field.field_type === 'file') {
                        const file = getFile(field.field_name)
                        return (
                          <div key={field.id} style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem', border: '1px solid #e5e7eb' }}>
                            <div style={{ fontSize: '1.3rem', color: '#666', marginBottom: '0.5rem', fontWeight: 600 }}>{field.field_label}{field.required && <span style={{ color: '#ef4444' }}> *</span>}</div>
                            {file ? (
                              <a href={file.file_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.8rem 1.5rem', background: '#667eea', color: 'white', borderRadius: '0.8rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>📎 {file.file_name}</a>
                            ) : (
                              <div style={{ fontSize: '1.6rem', color: '#999' }}>未登録</div>
                            )}
                          </div>
                        )
                      }
                      return <InfoItem key={field.id} label={field.field_label} value={getFieldValue(field.field_name)} fieldName={field.field_name} changeLogs={changeLogs} employeeId={String(employee.id)} />
                    })}
                  </div>
                </div>
              ))
              const sections = []
              if (regularEntries.length > 0 || commuteEntries.length === 0) {
                sections.push(
                  <div key={`cat-${category.id}`} ref={el => { sectionRefs.current[`cat-${category.id}`] = el }}
                    style={{ background: 'white', padding: '3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }}>
                    <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', marginBottom: '0.8rem', color: '#333' }}>{category.category_label}</h2>
                    {category.description && <p style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2rem' }}>{category.description}</p>}
                    {renderGroupContent(regularEntries)}
                  </div>
                )
              }
              if (commuteEntries.length > 0) {
                sections.push(
                  <div key={`commute-${category.id}`} ref={el => { sectionRefs.current[`commute-${category.id}`] = el }}
                    style={{ background: 'white', padding: '3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }}>
                    <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', marginBottom: '0.8rem', color: '#333' }}>通勤情報</h2>
                    {renderGroupContent(commuteEntries)}
                  </div>
                )
              }
              return sections
            })}
          </>
        )}

        {/* ===== 家族情報タブ ===== */}
        {activeTab === 'family' && (
          <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', color: '#333' }}>家族情報</h2>
              <button onClick={() => router.push(`/dashboard/employees/${employee.id}/edit?tab=family`)}
                style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
                ＋ 家族を追加・編集
              </button>
            </div>

            {familyMembers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '5rem', color: '#999' }}>
                <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>👨‍👩‍👧</div>
                <div style={{ fontSize: '1.6rem' }}>家族情報が登録されていません</div>
                <div style={{ fontSize: '1.4rem', marginTop: '0.5rem' }}>「家族を追加・編集」ボタンから登録してください</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {familyMembers.map(fam => (
                  <div key={fam.id} style={{ padding: '2rem', background: '#f9fafb', borderRadius: '1.5rem', border: '1px solid #e5e7eb' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
                        <div style={{ width: '5rem', height: '5rem', borderRadius: '50%', background: 'linear-gradient(135deg, #374151, #1f2937)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '2rem', fontWeight: 900 }}>
                          {getFamilyName(fam).charAt(0) || '？'}
                        </div>
                        <div>
                          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#333' }}>{getFamilyName(fam)}</div>
                          <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '1.3rem', color: '#666' }}>続柄: <strong>{fam.relationship}</strong></span>
                            {fam.birth_date && <span style={{ fontSize: '1.3rem', color: '#666' }}>生年月日: <strong>{formatDate(fam.birth_date, dateMode)}</strong></span>}
                            {fam.gender && <span style={{ fontSize: '1.3rem', color: '#666' }}>性別: <strong>{fam.gender}</strong></span>}
                            {fam.occupation && <span style={{ fontSize: '1.3rem', color: '#666' }}>職業: <strong>{fam.occupation}</strong></span>}
                            {fam.residence && <span style={{ fontSize: '1.3rem', color: '#666' }}>同居: <strong>{fam.residence}</strong></span>}
                          </div>
                          <div style={{ display: 'flex', gap: '0.8rem', marginTop: '0.8rem', flexWrap: 'wrap' }}>
                            <span style={{ padding: '0.3rem 1rem', background: fam.my_number_status === 'registered' ? '#d1fae5' : '#fee2e2', color: fam.my_number_status === 'registered' ? '#065f46' : '#991b1b', borderRadius: '2rem', fontSize: '1.2rem', fontWeight: 700 }}>
                              マイナンバー: {fam.my_number_status === 'registered' ? '登録済み' : '未登録'}
                            </span>
                            {fam.social_insurance_status && (
                              <span style={{ padding: '0.3rem 1rem', background: fam.social_insurance_status === '扶養する' ? '#dbeafe' : '#f3f4f6', color: fam.social_insurance_status === '扶養する' ? '#1e40af' : '#6b7280', borderRadius: '2rem', fontSize: '1.2rem', fontWeight: 700 }}>
                                社保: {fam.social_insurance_status}
                              </span>
                            )}
                            {fam.social_insurance_end_date && (
                              <span style={{ fontSize: '1.2rem', color: '#666' }}>社保脱退日: <strong>{fam.social_insurance_end_date}</strong></span>
                            )}
                            {fam.tax_status && (
                              <span style={{ padding: '0.3rem 1rem', background: fam.tax_status.includes('扶養する') ? '#fef3c7' : '#f3f4f6', color: fam.tax_status.includes('扶養する') ? '#92400e' : '#6b7280', borderRadius: '2rem', fontSize: '1.2rem', fontWeight: 700 }}>
                                税法: {fam.tax_status}
                              </span>
                            )}
                            {fam.tax_end_date && (
                              <span style={{ fontSize: '1.2rem', color: '#666' }}>税法脱退日: <strong>{fam.tax_end_date}</strong></span>
                            )}
                            {fam.social_insurance_deletion_reason && (
                              <span style={{ fontSize: '1.2rem', color: '#666' }}>社保脱退理由: <strong>{fam.social_insurance_deletion_reason}</strong></span>
                            )}
                            {fam.deletion_reason && (
                              <span style={{ fontSize: '1.2rem', color: '#666' }}>税法脱退理由: <strong>{fam.deletion_reason}</strong></span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <button onClick={() => router.push(`/dashboard/employees/${employee.id}/edit?tab=family`)}
                          style={{ padding: '0.8rem 1.5rem', background: '#667eea', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 'bold', cursor: 'pointer' }}>✏️ 編集</button>
                        <button onClick={() => setShowFamilyDeleteConfirm(fam.id)}
                          style={{ padding: '0.8rem 1.5rem', background: '#fee2e2', color: '#ef4444', border: '2px solid #fca5a5', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 'bold', cursor: 'pointer' }}>🗑️</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 右サイドバー（基本情報タブのみ） */}
      {activeTab === 'info' && (
        <div style={{ width: '220px', flexShrink: 0, padding: '3rem 1.5rem 3rem 0' }}>
          <div style={{ position: 'sticky', top: '2rem', background: 'white', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
            <div style={{ padding: '1.5rem 1.8rem', background: 'linear-gradient(135deg, #1f2937 0%, #111827 100%)', color: 'white' }}>
              <div style={{ fontSize: '1.3rem', fontWeight: 'bold' }}>セクション</div>
            </div>
            <nav style={{ padding: '0.8rem 0' }}>
              {navItems.map(item => {
                const isActive = activeSection === item.key
                return (
                  <button key={item.key} onClick={() => scrollToSection(item.key)}
                    style={{ display: 'block', width: '100%', textAlign: 'left', padding: '1rem 1.8rem', background: isActive ? '#fef2f2' : 'transparent', color: isActive ? '#dc2626' : '#555', border: 'none', borderLeft: isActive ? '3px solid #dc2626' : '3px solid transparent', fontSize: '1.3rem', fontWeight: isActive ? 700 : 500, cursor: 'pointer' }}>
                    {item.label}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>
      )}

      {/* 従業員削除確認 */}
      {showDeleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '1.5rem', padding: '3rem', maxWidth: '480px', width: '90%' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>削除の確認</h2>
            <p style={{ fontSize: '1.6rem', marginBottom: '2.5rem', color: '#374151' }}>
              <strong>{employee.name}</strong> さんを削除してもよろしいですか？<br />
              <span style={{ color: '#ef4444', fontSize: '1.4rem' }}>この操作は取り消せません。</span>
            </p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={handleDelete} style={{ flex: 1, padding: '1.2rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>削除する</button>
              <button onClick={() => setShowDeleteConfirm(false)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {/* 家族削除確認 */}
      {showFamilyDeleteConfirm !== null && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '1.5rem', padding: '3rem', maxWidth: '420px', width: '90%' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>削除の確認</h2>
            <p style={{ fontSize: '1.5rem', marginBottom: '2rem', color: '#374151' }}>この家族情報を削除してもよろしいですか？<br /><span style={{ color: '#ef4444', fontSize: '1.3rem' }}>この操作は取り消せません。</span></p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={() => handleDeleteFamily(showFamilyDeleteConfirm)} style={{ flex: 1, padding: '1.2rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>削除する</button>
              <button onClick={() => setShowFamilyDeleteConfirm(null)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function InfoItem({ label, value, fieldName, changeLogs, employeeId }: {
  label: string; value: string
  fieldName?: string; changeLogs?: ChangeLog[]; employeeId?: string
}) {
  const historyCount = fieldName && changeLogs ? changeLogs.filter(l => l.field_name === fieldName).length : 0
  return (
    <div style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem', border: '1px solid #e5e7eb' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <div style={{ fontSize: '1.3rem', color: '#666', fontWeight: 600 }}>{label}</div>
        {fieldName && employeeId && (
          <Link href={`/dashboard/employees/${employeeId}/history/${encodeURIComponent(fieldName)}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.2rem 0.7rem', background: historyCount > 0 ? '#fef2f2' : '#f3f4f6', color: historyCount > 0 ? '#dc2626' : '#9ca3af', border: `1px solid ${historyCount > 0 ? '#fecaca' : '#e5e7eb'}`, borderRadius: '2rem', fontSize: '1.1rem', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}>
            📋 {historyCount > 0 ? `${historyCount}件` : '履歴'}
          </Link>
        )}
      </div>
      <div style={{ fontSize: '1.7rem', color: '#333', fontWeight: 'bold' }}>{value}</div>
    </div>
  )
}