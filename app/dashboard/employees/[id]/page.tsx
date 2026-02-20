'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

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

// 和暦変換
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
  const [loading, setLoading] = useState(true)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [activeSection, setActiveSection] = useState<string>('status')
  const [dateMode, setDateMode] = useState<'seireki' | 'wareki'>('seireki')
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({})

  useEffect(() => {
    if (params.id) fetchAllData()
  }, [params.id])

  // スクロール監視でアクティブセクション更新
  useEffect(() => {
    const handleScroll = () => {
      const offsets = Object.entries(sectionRefs.current)
        .filter(([, el]) => el)
        .map(([key, el]) => ({ key, top: el!.getBoundingClientRect().top }))
        .filter(({ top }) => top <= 120)
      if (offsets.length > 0) {
        const last = offsets[offsets.length - 1]
        setActiveSection(last.key)
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [categories])

  const scrollToSection = (key: string) => {
    const el = sectionRefs.current[key]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const fetchAllData = async () => {
    try {
      setLoading(true)
      await Promise.all([fetchEmployee(), fetchCategories(), fetchFields(), fetchCustomData(), fetchFiles()])
    } catch (e) {
      console.error('データ取得エラー:', e)
    } finally {
      setLoading(false)
    }
  }

  const fetchEmployee = async () => {
    const { data, error } = await supabase.from('employees').select('*').eq('id', params.id).single()
    if (error) throw error
    if (data) {
      setEmployee({
        ...data,
        name: data.last_name && data.first_name ? `${data.last_name} ${data.first_name}` : data.name || '',
      })
    }
  }

  const fetchCategories = async () => {
    const { data, error } = await supabase.from('form_categories').select('*').eq('is_active', true).order('order_index')
    if (!error) setCategories(data || [])
  }

  const fetchFields = async () => {
    const { data, error } = await supabase.from('form_fields').select('*').eq('is_active', true).order('order_index')
    if (!error) setFields(data || [])
  }

  const fetchCustomData = async () => {
    const { data, error } = await supabase.from('employee_custom_data').select('field_name, field_value').eq('employee_id', params.id)
    if (!error) setCustomData(data || [])
  }

  const fetchFiles = async () => {
    const { data, error } = await supabase.from('employee_files').select('*').eq('employee_id', params.id)
    if (!error) setFiles(data || [])
  }

  const handleDelete = async () => {
    if (!employee) return
    try {
      const { error } = await supabase.from('employees').delete().eq('id', employee.id)
      if (error) throw error
      alert('従業員を削除しました')
      router.push('/dashboard/employees')
    } catch (e) {
      console.error('削除エラー:', e)
      alert('従業員の削除に失敗しました')
    }
  }

  const getFieldValue = (fieldName: string): string => {
    if (employee && fieldName in employee) {
      const v = (employee as any)[fieldName]
      // 日付フィールドの場合は変換
      if ((fieldName === 'join_date' || fieldName.includes('date')) && v) {
        return formatDate(v, dateMode)
      }
      return v || '-'
    }
    const data = customData.find(d => d.field_name === fieldName)
    return data?.field_value || '-'
  }

  const getFile = (fieldName: string) => files.find(f => f.field_name === fieldName)

  // サイドバー用ナビアイテム構築
  const navItems = [
    { key: 'status', label: '📊 ステータス' },
    ...categories.map(c => ({ key: `cat-${c.id}`, label: c.category_label })),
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
      {/* 左サイドバー（ナビ） */}
      <Sidebar />

      {/* メインコンテンツ */}
      <div style={{ flex: 1, padding: '3rem', paddingRight: '2rem' }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '0.3rem' }}>従業員詳細</div>
            <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>{employee.name}</h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {/* 日付切替 */}
            <div style={{ display: 'flex', border: '2px solid #d1d5db', borderRadius: '0.8rem', overflow: 'hidden' }}>
              <button onClick={() => setDateMode('seireki')} style={{ padding: '0.8rem 1.4rem', background: dateMode === 'seireki' ? '#667eea' : 'white', color: dateMode === 'seireki' ? 'white' : '#555', border: 'none', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>西暦</button>
              <button onClick={() => setDateMode('wareki')} style={{ padding: '0.8rem 1.4rem', background: dateMode === 'wareki' ? '#667eea' : 'white', color: dateMode === 'wareki' ? 'white' : '#555', border: 'none', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>和暦</button>
            </div>
            <button onClick={() => router.push(`/dashboard/employees/${employee.id}/edit`)} style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>✏️ 編集</button>
            <button onClick={() => setShowDeleteConfirm(true)} style={{ padding: '1rem 2rem', background: '#fee2e2', color: '#ef4444', border: '2px solid #fca5a5', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>🗑️ 削除</button>
            <Link href="/dashboard/employees" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>← 一覧へ</Link>
          </div>
        </div>

        {/* ステータスカード */}
        <div
          ref={el => { sectionRefs.current['status'] = el }}
          id="section-status"
          style={{ background: employee.status === '在職' ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)' : employee.status === '休職' ? 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)' : 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)', color: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
        >
          <div style={{ fontSize: '1.4rem', opacity: 0.9, marginBottom: '0.3rem' }}>現在のステータス</div>
          <div style={{ fontSize: '2.8rem', fontWeight: 'bold' }}>{employee.status}</div>
          <div style={{ fontSize: '1.4rem', opacity: 0.85, marginTop: '0.5rem' }}>
            {employee.department} ／ {employee.position} ／ 入社日: {formatDate(employee.join_date, dateMode)}
          </div>
        </div>

        {/* カテゴリセクション */}
        {categories.map(category => {
          const catFields = fields.filter(f => f.category_id === category.id)
          if (catFields.length === 0) return null
          const grouped = catFields.reduce((acc, f) => {
            const g = f.field_group || '未分類'
            if (!acc[g]) acc[g] = []
            acc[g].push(f)
            return acc
          }, {} as Record<string, FormField[]>)
          const sectionKey = `cat-${category.id}`

          return (
            <div
              key={category.id}
              ref={el => { sectionRefs.current[sectionKey] = el }}
              id={`section-${sectionKey}`}
              style={{ background: 'white', padding: '3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }}
            >
              <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', marginBottom: '0.8rem', color: '#333' }}>{category.category_label}</h2>
              {category.description && <p style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2rem' }}>{category.description}</p>}

              {Object.entries(grouped).map(([group, groupFields]) => (
                <div key={group} style={{ marginBottom: '2.5rem' }}>
                  {group !== '未分類' && (
                    <h3 style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#667eea', marginBottom: '1.5rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e5e7eb' }}>
                      📁 {group}
                    </h3>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    {groupFields.map(field => {
                      if (field.field_type === 'file') {
                        const file = getFile(field.field_name)
                        return (
                          <div key={field.id} style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem', border: '1px solid #e5e7eb' }}>
                            <div style={{ fontSize: '1.3rem', color: '#666', marginBottom: '0.5rem', fontWeight: 600 }}>
                              {field.field_label}{field.required && <span style={{ color: '#ef4444' }}> *</span>}
                            </div>
                            {file ? (
                              <a href={file.file_url} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.8rem 1.5rem', background: '#667eea', color: 'white', borderRadius: '0.8rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>
                                📎 {file.file_name}
                              </a>
                            ) : (
                              <div style={{ fontSize: '1.6rem', color: '#999' }}>未登録</div>
                            )}
                          </div>
                        )
                      }
                      return (
                        <InfoItem
                          key={field.id}
                          label={`${field.field_label}${field.required ? ' *' : ''}`}
                          value={getFieldValue(field.field_name)}
                        />
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        })}
      </div>

      {/* 右サイドバー（セクションジャンプ） */}
      <div style={{ width: '220px', flexShrink: 0, padding: '3rem 1.5rem 3rem 0' }}>
        <div style={{ position: 'sticky', top: '2rem', background: 'white', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.08)', overflow: 'hidden' }}>
          <div style={{ padding: '1.5rem 1.8rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
            <div style={{ fontSize: '1.3rem', fontWeight: 'bold' }}>セクション</div>
          </div>
          <nav style={{ padding: '0.8rem 0' }}>
            {navItems.map(item => {
              const isActive = activeSection === item.key
              return (
                <button
                  key={item.key}
                  onClick={() => scrollToSection(item.key)}
                  style={{ display: 'block', width: '100%', textAlign: 'left', padding: '1rem 1.8rem', background: isActive ? '#eef2ff' : 'transparent', color: isActive ? '#4f46e5' : '#555', border: 'none', borderLeft: isActive ? '3px solid #4f46e5' : '3px solid transparent', fontSize: '1.3rem', fontWeight: isActive ? 700 : 500, cursor: 'pointer', transition: 'all 0.15s' }}
                >
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>
      </div>

      {/* 削除確認モーダル */}
      {showDeleteConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '1.5rem', padding: '3rem', maxWidth: '480px', width: '90%', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}>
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
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: '1.5rem', background: '#f9fafb', borderRadius: '1rem', border: '1px solid #e5e7eb' }}>
      <div style={{ fontSize: '1.3rem', color: '#666', marginBottom: '0.5rem', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: '1.7rem', color: '#333', fontWeight: 'bold' }}>{value}</div>
    </div>
  )
}

function Sidebar() {
  return (
    <div style={{ width: '320px', background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '2rem 1rem', flexShrink: 0 }}>
      <div style={{ marginBottom: '3rem', paddingBottom: '2rem', borderBottom: '2px solid rgba(255,255,255,0.2)' }}>
        <h2 style={{ fontSize: '2rem', fontWeight: 900, textAlign: 'center' }}>HR System</h2>
      </div>
      <nav>
        <MenuItem href="/dashboard" icon="🏠" label="ダッシュボード" />
        <MenuItem href="/dashboard/employees" icon="👥" label="従業員管理" active />
        <MenuItem href="/dashboard/invitations" icon="✉️" label="招待管理" />
        <MenuItem href="/dashboard/documents" icon="📄" label="書類管理" />
        <MenuItem href="/dashboard/workflow" icon="✅" label="ワークフロー" />
        <MenuItem href="/dashboard/mynumber" icon="🔒" label="マイナンバー" />
        <MenuItem href="/dashboard/settings" icon="⚙️" label="設定" />
      </nav>
    </div>
  )
}

function MenuItem({ href, icon, label, active }: { href: string; icon: string; label: string; active?: boolean }) {
  return (
    <Link href={href} style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem', marginBottom: '1rem', borderRadius: '1.5rem', textDecoration: 'none', color: 'white', fontSize: '1.6rem', fontWeight: 600, background: active ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.1)' }}>
      <span style={{ fontSize: '2rem' }}>{icon}</span>
      <span>{label}</span>
    </Link>
  )
}