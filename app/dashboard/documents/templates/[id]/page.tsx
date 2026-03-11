'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { EMPLOYEE_VARIABLES } from '@/app/components/DocumentEditor'
import { supabase } from '@/lib/supabase'

type Template = {
  id: number
  name: string
  admin_name: string | null
  requires_agreement: boolean
  content: string | null
  status: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export default function TemplateDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  const [template, setTemplate] = useState<Template | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.from('document_templates').select('*').eq('id', id).single()
      .then(({ data }) => {
        if (!data) router.push('/dashboard/documents/templates')
        else setTemplate(data)
        setLoading(false)
      })
  }, [id])

  async function handleToggleStatus() {
    if (!template) return
    const newStatus = template.status === '使用中' ? '未使用' : '使用中'
    await supabase.from('document_templates').update({ status: newStatus }).eq('id', id)
    setTemplate(t => t ? { ...t, status: newStatus } : t)
  }

  async function handleDuplicate() {
    if (!template) return
    const { data } = await supabase.from('document_templates').insert({
      name: `${template.name}（コピー）`,
      admin_name: template.admin_name,
      requires_agreement: template.requires_agreement,
      content: template.content,
      status: '未使用',
      created_by: template.created_by,
    }).select().single()
    if (data) router.push(`/dashboard/documents/templates/${data.id}`)
  }

  async function handleArchive() {
    if (!confirm(`「${template?.name}」をアーカイブしますか？`)) return
    await supabase.from('document_templates').update({ status: 'アーカイブ' }).eq('id', id)
    router.push('/dashboard/documents/templates')
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }
  if (!template) return null

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* パンくず */}
        <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '1.5rem' }}>
          <Link href="/dashboard/documents/templates" style={{ color: '#667eea', textDecoration: 'none' }}>← 書類テンプレート一覧に戻る</Link>
        </div>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flex: 1 }}>
              <span style={{
                display: 'inline-block',
                padding: '0.4rem 1rem',
                borderRadius: '0.6rem',
                fontSize: '1.2rem',
                fontWeight: 700,
                background: template.status === '使用中' ? '#d1fae5' : '#f3f4f6',
                color: template.status === '使用中' ? '#065f46' : '#6b7280',
                border: template.status === '使用中' ? '1.5px solid #10b981' : '1.5px solid #d1d5db',
                whiteSpace: 'nowrap',
              }}>
                {template.status}
              </span>
              <div>
                <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#333' }}>{template.name}</h1>
                {template.admin_name && (
                  <div style={{ fontSize: '1.3rem', color: '#999', marginTop: '0.3rem' }}>管理者向け名: {template.admin_name}</div>
                )}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '1rem', flexShrink: 0 }}>
              <button
                onClick={() => router.push(`/dashboard/documents/templates/${id}/edit`)}
                style={{ padding: '0.8rem 1.8rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 700, cursor: 'pointer' }}
              >
                ✏ 編集
              </button>
              <button
                onClick={handleDuplicate}
                style={{ padding: '0.8rem 1.8rem', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 700, cursor: 'pointer' }}
              >
                複製
              </button>
              <button
                onClick={handleArchive}
                style={{ padding: '0.8rem 1.8rem', background: '#f3f4f6', color: '#374151', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 700, cursor: 'pointer' }}
              >
                アーカイブ
              </button>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: '2rem', alignItems: 'start' }}>

          {/* 左：基本情報 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>基本情報</div>
              </div>
              <div style={{ padding: '2rem' }}>
                {[
                  { label: '合意の要否', value: template.requires_agreement ? '要' : '不要' },
                  { label: '合意・確認する人', value: template.requires_agreement ? '従業員' : '—' },
                  { label: '作成日', value: new Date(template.created_at).toLocaleDateString('ja-JP') },
                  { label: '更新日', value: new Date(template.updated_at).toLocaleDateString('ja-JP') },
                  { label: '作成者', value: template.created_by || '—' },
                ].map(({ label, value }) => (
                  <div key={label} style={{ padding: '1rem 0', borderBottom: '1px solid #f3f4f6' }}>
                    <div style={{ fontSize: '1.2rem', color: '#999', fontWeight: 600, marginBottom: '0.3rem' }}>{label}</div>
                    <div style={{ fontSize: '1.4rem', color: '#333' }}>{value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* 使用状況の切り替え */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', padding: '2rem' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 600, color: '#555', marginBottom: '1.2rem' }}>使用状況</div>
              <button
                onClick={handleToggleStatus}
                style={{
                  width: '100%',
                  padding: '1rem',
                  background: template.status === '使用中' ? '#fee2e2' : '#d1fae5',
                  color: template.status === '使用中' ? '#991b1b' : '#065f46',
                  border: 'none',
                  borderRadius: '0.8rem',
                  fontSize: '1.4rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {template.status === '使用中' ? '未使用に変更' : '使用中に変更'}
              </button>
            </div>

            {/* 従業員項目（参照用） */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>従業員項目</div>
              </div>
              <div style={{ padding: '1.5rem', maxHeight: '400px', overflowY: 'auto' }}>
                {EMPLOYEE_VARIABLES.map(v => (
                  <div key={v.variable} style={{ padding: '0.8rem', marginBottom: '0.4rem', background: '#f9fafb', borderRadius: '0.6rem' }}>
                    <div style={{ fontSize: '1.2rem', fontWeight: 600, color: '#333' }}>{v.label}</div>
                    <div style={{ fontSize: '1.1rem', color: '#667eea', fontFamily: 'monospace' }}>{v.variable}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 右：テンプレートプレビュー */}
          <div>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>テンプレート詳細</div>
                <button
                  onClick={() => router.push(`/dashboard/documents/templates/${id}/edit`)}
                  style={{ padding: '0.6rem 1.5rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '0.6rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  編集する
                </button>
              </div>
              <div style={{ padding: '3rem', minHeight: '600px', fontSize: '1.5rem', lineHeight: 1.8, color: '#333' }}>
                <style>{`
                  .tpl-preview table { width: 100%; min-width: 0 !important; border-collapse: collapse; margin: 1.5rem 0; table-layout: fixed; }
                  .tpl-preview th, .tpl-preview td { border: 1px solid #555; padding: 0.6rem 0.8rem; min-width: 0 !important; }
                  .tpl-preview th { background: #f3f4f6; font-weight: 700; }
                  .tpl-preview h1 { font-size: 2.2rem; font-weight: 800; margin: 1.5rem 0 1rem; }
                  .tpl-preview h2 { font-size: 1.8rem; font-weight: 700; margin: 1.2rem 0 0.8rem; }
                  .tpl-preview h3 { font-size: 1.6rem; font-weight: 600; margin: 1rem 0 0.6rem; }
                  .tpl-preview p { margin: 0.6rem 0; }
                  .tpl-preview ul, .tpl-preview ol { padding-left: 2rem; margin: 0.6rem 0; }
                  .tpl-preview strong { font-weight: 700; }
                  .tpl-preview em { font-style: italic; }
                  .tpl-preview u { text-decoration: underline; }
                  .tpl-preview s { text-decoration: line-through; }
                  .tpl-preview [style*="text-align: center"] { text-align: center; }
                  .tpl-preview [style*="text-align: right"] { text-align: right; }
                `}</style>
                <div
                  className="tpl-preview"
                  dangerouslySetInnerHTML={{ __html: template.content || '<p style="color: #999;">コンテンツがありません</p>' }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
