'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { EMPLOYEE_VARIABLES } from '@/app/components/DocumentEditor'
import { supabase } from '@/lib/supabase'

const DocumentEditor = dynamic(() => import('@/app/components/DocumentEditor'), { ssr: false })

export default function EditTemplatePage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [activeCategory, setActiveCategory] = useState('すべて')
  const [customVars, setCustomVars] = useState<{ label: string; variable: string; category: string }[]>([])
  const [varSearch, setVarSearch] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const FIXED_VAR_NAMES = new Set(['last_name', 'first_name', 'name', 'email', 'department', 'department_code', 'position', 'employment_type', 'location', 'status', 'join_date'])
  const [form, setForm] = useState({
    name: '',
    admin_name: '',
    requires_agreement: false,
    created_by: '',
  })
  const [content, setContent] = useState('')

  useEffect(() => {
    supabase.from('form_fields').select('field_name, field_label').eq('is_active', true).order('order_index')
      .then(({ data }) => {
        if (data) setCustomVars(data.filter(f => !FIXED_VAR_NAMES.has(f.field_name)).map(f => ({ label: f.field_label, variable: `{{custom_${f.field_name}}}`, category: 'カスタム情報' })))
      })
  }, [])

  useEffect(() => {
    supabase.from('document_templates').select('*').eq('id', id).single()
      .then(({ data }) => {
        if (!data) { router.push('/dashboard/documents/templates'); return }
        setForm({
          name: data.name,
          admin_name: data.admin_name || '',
          requires_agreement: data.requires_agreement,
          created_by: data.created_by || '',
        })
        setContent(data.content || '')
        setLoading(false)
      })
  }, [id])

  async function handleSave() {
    if (!form.name.trim()) {
      alert('テンプレート名は必須です')
      return
    }
    setSaving(true)
    const { error } = await supabase.from('document_templates').update({
      name: form.name,
      admin_name: form.admin_name || null,
      requires_agreement: form.requires_agreement,
      content,
      created_by: form.created_by || null,
      updated_at: new Date().toISOString(),
    }).eq('id', id)

    if (error) {
      alert('更新に失敗しました: ' + error.message)
      setSaving(false)
      return
    }
    router.push(`/dashboard/documents/templates/${id}`)
  }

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

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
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
              <Link href={`/dashboard/documents/templates/${id}`} style={{ color: '#667eea', textDecoration: 'none' }}>← {form.name}に戻る</Link>
            </div>
            <h1 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#333' }}>
              書類テンプレート「{form.name}」の編集
            </h1>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '2rem', alignItems: 'start' }}>
          {/* 左：メイン */}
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
                  <input type="text" value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>管理者向けテンプレート名（従業員には公開されません）</label>
                  <input type="text" value={form.admin_name} onChange={(e) => setForm(f => ({ ...f, admin_name: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>このテンプレートで作成される書類のタイプ</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '1.2rem', cursor: 'pointer' }}>
                      <input type="radio" checked={form.requires_agreement} onChange={() => setForm(f => ({ ...f, requires_agreement: true }))} style={{ marginTop: '0.3rem', accentColor: '#667eea', width: '18px', height: '18px' }} />
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>合意が必要な書類</div>
                        <div style={{ fontSize: '1.2rem', color: '#777', marginTop: '0.2rem' }}>例）雇用契約書、秘密保持契約書</div>
                      </div>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '1.2rem', cursor: 'pointer' }}>
                      <input type="radio" checked={!form.requires_agreement} onChange={() => setForm(f => ({ ...f, requires_agreement: false }))} style={{ marginTop: '0.3rem', accentColor: '#667eea', width: '18px', height: '18px' }} />
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>合意が要らない書類</div>
                        <div style={{ fontSize: '1.2rem', color: '#777', marginTop: '0.2rem' }}>例）辞令、労働条件通知</div>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* エディタ */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>レイアウト</div>
              </div>
              <div style={{ padding: '2rem' }}>
                <div style={{ fontSize: '1.3rem', color: '#777', marginBottom: '1.5rem', background: '#fffbeb', padding: '1rem 1.5rem', borderRadius: '0.8rem', borderLeft: '3px solid #f59e0b' }}>
                  💡 右側のパネルから変数をコピーして、エディタ内にペーストしてください。
                </div>
                <DocumentEditor content={content} onChange={setContent} />
              </div>
            </div>

            {/* 保存ボタン */}
            <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end' }}>
              <button
                onClick={() => router.push(`/dashboard/documents/templates/${id}`)}
                style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                キャンセル
              </button>
              <button
                onClick={handleSave}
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
                {saving ? '更新中...' : '更新する'}
              </button>
            </div>
          </div>

          {/* 右：変数パネル */}
          <div style={{ position: 'sticky', top: '2rem' }}>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.2rem 1.5rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>変数を挿入</div>
                <div style={{ fontSize: '1.1rem', color: 'rgba(255,255,255,0.7)', marginTop: '0.2rem' }}>クリックでコピー → Ctrl+Vでペースト</div>
              </div>
              {/* 検索 */}
              <div style={{ padding: '0.8rem 1rem', borderBottom: '1px solid #e5e7eb' }}>
                <input type="text" placeholder="🔍 変数を検索..." value={varSearch} onChange={e => setVarSearch(e.target.value)} style={{ width: '100%', padding: '0.6rem 1rem', fontSize: '1.3rem', border: '1.5px solid #e5e7eb', borderRadius: '0.6rem', outline: 'none', boxSizing: 'border-box' as const }} />
              </div>
              {/* カテゴリタブ */}
              <div style={{ display: 'flex', flexWrap: 'wrap', borderBottom: '1px solid #e5e7eb' }}>
                {categories.map(cat => (
                  <button key={cat} onClick={() => setActiveCategory(cat)} style={{ flex: 'none', padding: '0.5rem 0.8rem', background: activeCategory === cat ? '#f0f0ff' : 'white', color: activeCategory === cat ? '#667eea' : '#888', border: 'none', borderBottom: activeCategory === cat ? '2px solid #667eea' : '2px solid transparent', fontSize: '1.15rem', fontWeight: activeCategory === cat ? 700 : 400, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {cat}
                  </button>
                ))}
              </div>
              {/* 変数タグ一覧 */}
              <div style={{ padding: '1rem', maxHeight: '380px', overflowY: 'auto' }}>
                {filteredVars.length === 0 ? (
                  <div style={{ fontSize: '1.3rem', color: '#999', textAlign: 'center', padding: '2rem 0' }}>該当なし</div>
                ) : (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {filteredVars.map(v => (
                      <button key={v.variable} onClick={() => { navigator.clipboard.writeText(v.variable); setCopied(v.variable); setTimeout(() => setCopied(null), 1500) }} title={v.variable} style={{ padding: '0.4rem 0.9rem', background: copied === v.variable ? '#d1fae5' : '#f0f4ff', color: copied === v.variable ? '#065f46' : '#667eea', border: `1px solid ${copied === v.variable ? '#a7f3d0' : '#c7d2fe'}`, borderRadius: '2rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.15s' }}>
                        {copied === v.variable ? '✓ コピー済み' : v.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div style={{ padding: '0.8rem 1.2rem', borderTop: '1px solid #e5e7eb', fontSize: '1.05rem', color: '#999' }}>
                💡 タグをクリックでコピー → エディタにCtrl+Vでペースト。ホバーで変数名確認。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
