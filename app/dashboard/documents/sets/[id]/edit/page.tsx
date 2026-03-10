'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

type Template = {
  id: number
  name: string
  admin_name: string | null
  requires_agreement: boolean
  status: string
}

type SelectedTemplate = Template & { order_index: number; set_template_id?: number }

export default function EditDocumentSetPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [templates, setTemplates] = useState<Template[]>([])
  const [selected, setSelected] = useState<SelectedTemplate[]>([])
  const [form, setForm] = useState({ name: '', description: '', created_by: '' })

  useEffect(() => {
    Promise.all([
      supabase.from('document_sets').select('*').eq('id', id).single(),
      supabase
        .from('document_set_templates')
        .select('id, order_index, template:template_id(id, name, admin_name, requires_agreement, status)')
        .eq('set_id', id)
        .order('order_index'),
      supabase.from('document_templates').select('id, name, admin_name, requires_agreement, status').neq('status', 'アーカイブ').order('created_at', { ascending: false }),
    ]).then(([setRes, stRes, tmplRes]) => {
      if (!setRes.data) { router.push('/dashboard/documents/sets'); return }
      setForm({
        name: setRes.data.name,
        description: setRes.data.description || '',
        created_by: setRes.data.created_by || '',
      })
      const stData = (stRes.data || []) as any[]
      setSelected(stData.map(st => ({
        ...st.template,
        order_index: st.order_index,
        set_template_id: st.id,
      })))
      setTemplates(tmplRes.data || [])
      setLoading(false)
    })
  }, [id])

  function addTemplate(t: Template) {
    if (selected.find(s => s.id === t.id)) return
    setSelected(prev => [...prev, { ...t, order_index: prev.length + 1 }])
  }

  function removeTemplate(templateId: number) {
    setSelected(prev => {
      const filtered = prev.filter(s => s.id !== templateId)
      return filtered.map((s, i) => ({ ...s, order_index: i + 1 }))
    })
  }

  function moveUp(index: number) {
    if (index === 0) return
    setSelected(prev => {
      const next = [...prev]
      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
      return next.map((s, i) => ({ ...s, order_index: i + 1 }))
    })
  }

  function moveDown(index: number) {
    setSelected(prev => {
      if (index >= prev.length - 1) return prev
      const next = [...prev]
      ;[next[index], next[index + 1]] = [next[index + 1], next[index]]
      return next.map((s, i) => ({ ...s, order_index: i + 1 }))
    })
  }

  async function handleSave() {
    if (!form.name.trim()) {
      alert('セット名は必須です')
      return
    }
    if (selected.length === 0) {
      alert('テンプレートを1件以上選択してください')
      return
    }
    setSaving(true)

    const { error: setError } = await supabase.from('document_sets').update({
      name: form.name,
      description: form.description || null,
      created_by: form.created_by || null,
      updated_at: new Date().toISOString(),
    }).eq('id', id)

    if (setError) {
      alert('更新に失敗しました: ' + setError.message)
      setSaving(false)
      return
    }

    // 既存の関連を削除して再作成
    await supabase.from('document_set_templates').delete().eq('set_id', id)

    const templateRows = selected.map(s => ({
      set_id: Number(id),
      template_id: s.id,
      order_index: s.order_index,
    }))

    const { error: tmplError } = await supabase.from('document_set_templates').insert(templateRows)

    if (tmplError) {
      alert('テンプレート更新に失敗しました: ' + tmplError.message)
      setSaving(false)
      return
    }

    router.push(`/dashboard/documents/sets/${id}`)
  }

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

  const availableTemplates = templates.filter(t => !selected.find(s => s.id === t.id))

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
              <Link href={`/dashboard/documents/sets/${id}`} style={{ color: '#667eea', textDecoration: 'none' }}>← {form.name}に戻る</Link>
            </div>
            <h1 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#333' }}>書類セット「{form.name}」の編集</h1>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', alignItems: 'start' }}>

          {/* 左：基本設定 + 選択済みテンプレート */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* 基本設定 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>基本設定</div>
              </div>
              <div style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div>
                  <label style={labelStyle}>
                    セット名
                    <span style={{ color: '#ef4444', marginLeft: '0.5rem' }}>必須</span>
                  </label>
                  <input type="text" value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>説明（任意）</label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
                    rows={3}
                    style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.6 }}
                  />
                </div>
                <div>
                  <label style={labelStyle}>作成者（任意）</label>
                  <input type="text" value={form.created_by} onChange={(e) => setForm(f => ({ ...f, created_by: e.target.value }))} style={{ ...inputStyle, maxWidth: '300px' }} />
                </div>
              </div>
            </div>

            {/* 選択済みテンプレート */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>選択済みテンプレート</div>
                <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.85)', background: 'rgba(255,255,255,0.2)', padding: '0.4rem 1rem', borderRadius: '1rem' }}>
                  {selected.length}件
                </div>
              </div>

              {selected.length === 0 ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: '#999', fontSize: '1.4rem' }}>
                  右のパネルからテンプレートを追加してください
                </div>
              ) : (
                <div style={{ padding: '1.5rem' }}>
                  {selected.map((t, i) => (
                    <div
                      key={t.id}
                      style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1.2rem 1.5rem', marginBottom: '0.8rem', background: '#f9fafb', borderRadius: '1rem', border: '1px solid #e5e7eb' }}
                    >
                      <div style={{ color: '#999', fontSize: '1.4rem', fontWeight: 700, minWidth: '2.5rem', textAlign: 'center' }}>{i + 1}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '1.4rem', fontWeight: 600, color: '#333' }}>{t.name}</div>
                        {t.admin_name && <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.2rem' }}>{t.admin_name}</div>}
                        <div style={{ marginTop: '0.4rem' }}>
                          <span style={{ padding: '0.2rem 0.7rem', borderRadius: '0.4rem', fontSize: '1.1rem', fontWeight: 600, background: t.requires_agreement ? '#fef3c7' : '#f0fdf4', color: t.requires_agreement ? '#92400e' : '#166534' }}>
                            {t.requires_agreement ? '合意必要' : '通知のみ'}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <button onClick={() => moveUp(i)} disabled={i === 0} style={{ padding: '0.3rem 0.6rem', background: i === 0 ? '#f3f4f6' : '#e0e7ff', color: i === 0 ? '#ccc' : '#3730a3', border: 'none', borderRadius: '0.4rem', cursor: i === 0 ? 'default' : 'pointer', fontSize: '1.2rem' }}>▲</button>
                        <button onClick={() => moveDown(i)} disabled={i === selected.length - 1} style={{ padding: '0.3rem 0.6rem', background: i === selected.length - 1 ? '#f3f4f6' : '#e0e7ff', color: i === selected.length - 1 ? '#ccc' : '#3730a3', border: 'none', borderRadius: '0.4rem', cursor: i === selected.length - 1 ? 'default' : 'pointer', fontSize: '1.2rem' }}>▼</button>
                      </div>
                      <button onClick={() => removeTemplate(t.id)} style={{ padding: '0.5rem 0.8rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '0.6rem', fontSize: '1.3rem', cursor: 'pointer' }}>✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 保存ボタン */}
            <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end' }}>
              <button
                onClick={() => router.push(`/dashboard/documents/sets/${id}`)}
                style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                キャンセル
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                style={{ padding: '1.2rem 3rem', background: saving ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer', boxShadow: saving ? 'none' : '0 4px 15px rgba(102,126,234,0.4)' }}
              >
                {saving ? '更新中...' : '更新する'}
              </button>
            </div>
          </div>

          {/* 右：テンプレート選択パネル */}
          <div style={{ position: 'sticky', top: '2rem' }}>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>テンプレートを追加</div>
                <div style={{ fontSize: '1.1rem', color: 'rgba(255,255,255,0.7)', marginTop: '0.3rem' }}>クリックでセットに追加</div>
              </div>
              <div style={{ padding: '1.5rem', maxHeight: '600px', overflowY: 'auto' }}>
                {availableTemplates.length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#999', fontSize: '1.4rem', padding: '2rem' }}>
                    {templates.length === 0 ? 'テンプレートがありません' : 'すべてのテンプレートが追加済みです'}
                  </div>
                ) : (
                  availableTemplates.map(t => (
                    <div
                      key={t.id}
                      onClick={() => addTemplate(t)}
                      style={{ padding: '1.2rem 1.5rem', marginBottom: '0.8rem', background: '#f9fafb', borderRadius: '1rem', cursor: 'pointer', border: '1px solid transparent', transition: 'all 0.15s' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#e0e7ff'; e.currentTarget.style.border = '1px solid #667eea' }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = '#f9fafb'; e.currentTarget.style.border = '1px solid transparent' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '1.4rem', fontWeight: 600, color: '#333' }}>{t.name}</div>
                          {t.admin_name && <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.2rem' }}>{t.admin_name}</div>}
                          <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                            <span style={{ padding: '0.2rem 0.7rem', borderRadius: '0.4rem', fontSize: '1.1rem', fontWeight: 600, background: t.requires_agreement ? '#fef3c7' : '#f0fdf4', color: t.requires_agreement ? '#92400e' : '#166534' }}>
                              {t.requires_agreement ? '合意必要' : '通知のみ'}
                            </span>
                          </div>
                        </div>
                        <div style={{ marginLeft: '1rem', color: '#667eea', fontSize: '1.8rem', fontWeight: 700, flexShrink: 0 }}>＋</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
