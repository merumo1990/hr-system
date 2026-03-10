'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

const DOC_TABS = [
  { label: '書類一覧', href: '/dashboard/documents' },
  { label: '書類テンプレート', href: '/dashboard/documents/templates' },
  { label: '書類セット', href: '/dashboard/documents/sets' },
]

type Template = {
  id: number
  name: string
  admin_name: string | null
  requires_agreement: boolean
  status: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export default function TemplatesPage() {
  const router = useRouter()
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetchTemplates()
  }, [])

  async function fetchTemplates() {
    setLoading(true)
    const { data } = await supabase
      .from('document_templates')
      .select('*')
      .order('created_at', { ascending: false })
    setTemplates(data || [])
    setLoading(false)
  }

  async function handleArchive(id: number, name: string) {
    if (!confirm(`「${name}」をアーカイブしますか？`)) return
    await supabase.from('document_templates').update({ status: 'アーカイブ' }).eq('id', id)
    fetchTemplates()
  }

  const filtered = templates.filter(t =>
    t.status !== 'アーカイブ' &&
    (t.name.includes(search) || (t.admin_name || '').includes(search))
  )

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
              <Link href="/dashboard/documents" style={{ color: '#667eea', textDecoration: 'none' }}>書類管理</Link>
              {' › '}書類テンプレート
            </div>
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>書類テンプレート一覧</h1>
          </div>
          <button
            onClick={() => router.push('/dashboard/documents/templates/new')}
            style={{
              padding: '1.2rem 2.5rem',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '1rem',
              fontSize: '1.6rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              boxShadow: '0 4px 15px rgba(102,126,234,0.4)',
            }}
          >
            ＋ テンプレートの作成
          </button>
        </div>

        {/* サブナビ */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem' }}>
          {DOC_TABS.map(tab => {
            const active = tab.href === '/dashboard/documents/templates'
            return (
              <Link key={tab.href} href={tab.href} style={{
                padding: '0.9rem 2rem',
                borderRadius: '1rem',
                fontSize: '1.4rem',
                fontWeight: active ? 700 : 500,
                background: active ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : 'white',
                color: active ? 'white' : '#666',
                textDecoration: 'none',
                boxShadow: active ? '0 4px 12px rgba(102,126,234,0.3)' : '0 2px 8px rgba(0,0,0,0.05)',
              }}>
                {tab.label}
              </Link>
            )
          })}
        </div>

        {/* 検索 */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="テンプレート名で検索"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ flex: 1, padding: '1rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none' }}
            />
            <Link
              href="/dashboard/documents/templates?archived=1"
              style={{ fontSize: '1.4rem', color: '#667eea', textDecoration: 'none', whiteSpace: 'nowrap' }}
            >
              アーカイブしたテンプレート
            </Link>
          </div>
        </div>

        {/* テーブル */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          {/* テーブルヘッダー */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '120px 1fr 120px 120px 130px 110px 80px',
            background: '#f9fafb',
            borderBottom: '2px solid #e5e7eb',
            padding: '1.2rem 2rem',
          }}>
            {['使用状況', 'テンプレート名', '合意の要否', '作成日', '更新日', '作成者', '操作'].map(h => (
              <div key={h} style={{ fontSize: '1.3rem', fontWeight: 700, color: '#666' }}>{h}</div>
            ))}
          </div>

          {loading ? (
            <div style={{ padding: '5rem', textAlign: 'center', fontSize: '1.6rem', color: '#999' }}>読み込み中...</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '6rem', textAlign: 'center' }}>
              <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📄</div>
              <div style={{ fontSize: '1.8rem', color: '#666', fontWeight: 600, marginBottom: '1.5rem' }}>
                テンプレートがまだ作成されていません
              </div>
              <button
                onClick={() => router.push('/dashboard/documents/templates/new')}
                style={{ padding: '1.2rem 3rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                最初のテンプレートを作成
              </button>
            </div>
          ) : (
            filtered.map((t, i) => (
              <div
                key={t.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '120px 1fr 120px 120px 130px 110px 80px',
                  padding: '1.6rem 2rem',
                  borderBottom: i < filtered.length - 1 ? '1px solid #f3f4f6' : 'none',
                  alignItems: 'center',
                  transition: 'background 0.15s',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#fafafa'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
              >
                {/* 使用状況 */}
                <div>
                  <span style={{
                    display: 'inline-block',
                    padding: '0.4rem 1rem',
                    borderRadius: '0.6rem',
                    fontSize: '1.2rem',
                    fontWeight: 700,
                    background: t.status === '使用中' ? '#d1fae5' : '#f3f4f6',
                    color: t.status === '使用中' ? '#065f46' : '#6b7280',
                    border: t.status === '使用中' ? '1.5px solid #10b981' : '1.5px solid #d1d5db',
                  }}>
                    {t.status === '使用中' ? '使用中' : '未使用'}
                  </span>
                </div>

                {/* テンプレート名 */}
                <div>
                  <Link
                    href={`/dashboard/documents/templates/${t.id}`}
                    style={{ fontSize: '1.5rem', color: '#667eea', textDecoration: 'none', fontWeight: 600 }}
                    onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                    onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                  >
                    {t.name}
                  </Link>
                  {t.admin_name && (
                    <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.2rem' }}>{t.admin_name}</div>
                  )}
                </div>

                {/* 合意の要否 */}
                <div style={{ fontSize: '1.4rem', color: '#333' }}>
                  {t.requires_agreement ? '要' : '不要'}
                </div>

                {/* 作成日 */}
                <div style={{ fontSize: '1.3rem', color: '#666' }}>
                  {t.created_at ? new Date(t.created_at).toLocaleDateString('ja-JP') : '—'}
                </div>

                {/* 更新日 */}
                <div style={{ fontSize: '1.3rem', color: '#666' }}>
                  {t.updated_at ? new Date(t.updated_at).toLocaleDateString('ja-JP') : '—'}
                </div>

                {/* 作成者 */}
                <div style={{ fontSize: '1.3rem', color: '#666' }}>{t.created_by || '—'}</div>

                {/* 操作 */}
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button
                    onClick={() => router.push(`/dashboard/documents/templates/${t.id}/edit`)}
                    style={{ padding: '0.5rem 1rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    編集
                  </button>
                  <button
                    onClick={() => handleArchive(t.id, t.name)}
                    style={{ padding: '0.5rem 1rem', background: '#f3f4f6', color: '#6b7280', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    ⋯
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div style={{ marginTop: '1.5rem', textAlign: 'right', fontSize: '1.4rem', color: '#999' }}>
          {filtered.length}件のテンプレート
        </div>
      </div>
    </div>
  )
}
