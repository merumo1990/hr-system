'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

type DocumentSet = {
  id: number
  name: string
  description: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  template_count?: number
}

export default function DocumentSetsPage() {
  const router = useRouter()
  const [sets, setSets] = useState<DocumentSet[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetchSets()
  }, [])

  async function fetchSets() {
    setLoading(true)
    const { data } = await supabase
      .from('document_sets')
      .select(`
        *,
        document_set_templates(count)
      `)
      .order('created_at', { ascending: false })

    if (data) {
      const enriched = data.map((s: any) => ({
        ...s,
        template_count: s.document_set_templates?.[0]?.count ?? 0,
      }))
      setSets(enriched)
    }
    setLoading(false)
  }

  async function handleDelete(id: number, name: string) {
    if (!confirm(`「${name}」を削除しますか？\nこの操作は元に戻せません。`)) return
    await supabase.from('document_set_templates').delete().eq('set_id', id)
    await supabase.from('document_sets').delete().eq('id', id)
    fetchSets()
  }

  const filtered = sets.filter(s =>
    s.name.includes(search) || (s.description || '').includes(search)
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
          marginBottom: '2rem',
          boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.4rem' }}>
              <Link href="/dashboard/documents" style={{ color: '#667eea', textDecoration: 'none' }}>書類管理</Link>
              {' › '}書類セット
            </div>
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>書類セット一覧</h1>
          </div>
          <button
            onClick={() => router.push('/dashboard/documents/sets/new')}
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
            ＋ セットの作成
          </button>
        </div>

        {/* サブナビ */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem' }}>
          {[
            { label: '書類一覧', href: '/dashboard/documents' },
            { label: '書類テンプレート', href: '/dashboard/documents/templates' },
            { label: '書類セット', href: '/dashboard/documents/sets' },
          ].map(tab => {
            const active = tab.href === '/dashboard/documents/sets'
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

        {/* 説明 */}
        <div style={{
          background: '#f0f4ff',
          border: '1px solid #c7d2fe',
          borderRadius: '1.5rem',
          padding: '1.5rem 2rem',
          marginBottom: '2rem',
          fontSize: '1.4rem',
          color: '#4338ca',
          lineHeight: 1.7,
        }}>
          <strong>書類セットとは？</strong><br />
          複数の書類テンプレートをまとめたセットです。例えば「入社手続き一式」として「雇用契約書」「秘密保持契約書」「労働条件通知書」をまとめ、従業員に一括で送付できます。
        </div>

        {/* 検索 */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <input
            type="text"
            placeholder="セット名・説明で検索"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', padding: '1rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }}
          />
        </div>

        {/* テーブル */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          {/* テーブルヘッダー */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 140px 130px 130px 110px 100px',
            background: '#f9fafb',
            borderBottom: '2px solid #e5e7eb',
            padding: '1.2rem 2rem',
          }}>
            {['セット名', 'テンプレート数', '作成日', '更新日', '作成者', '操作'].map(h => (
              <div key={h} style={{ fontSize: '1.3rem', fontWeight: 700, color: '#666' }}>{h}</div>
            ))}
          </div>

          {loading ? (
            <div style={{ padding: '5rem', textAlign: 'center', fontSize: '1.6rem', color: '#999' }}>読み込み中...</div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '6rem', textAlign: 'center' }}>
              <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📦</div>
              <div style={{ fontSize: '1.8rem', color: '#666', fontWeight: 600, marginBottom: '1.5rem' }}>
                書類セットがまだ作成されていません
              </div>
              <div style={{ fontSize: '1.4rem', color: '#999', marginBottom: '2rem' }}>
                複数の書類テンプレートをまとめて従業員に一括送付できます
              </div>
              <button
                onClick={() => router.push('/dashboard/documents/sets/new')}
                style={{ padding: '1.2rem 3rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                最初のセットを作成
              </button>
            </div>
          ) : (
            filtered.map((s, i) => (
              <div
                key={s.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 140px 130px 130px 110px 100px',
                  padding: '1.6rem 2rem',
                  borderBottom: i < filtered.length - 1 ? '1px solid #f3f4f6' : 'none',
                  alignItems: 'center',
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#fafafa'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'white'}
              >
                {/* セット名 */}
                <div>
                  <Link
                    href={`/dashboard/documents/sets/${s.id}`}
                    style={{ fontSize: '1.5rem', color: '#667eea', textDecoration: 'none', fontWeight: 600 }}
                    onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                    onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                  >
                    {s.name}
                  </Link>
                  {s.description && (
                    <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.2rem' }}>{s.description}</div>
                  )}
                </div>

                {/* テンプレート数 */}
                <div>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.4rem 1rem',
                    background: '#e0e7ff',
                    color: '#3730a3',
                    borderRadius: '0.6rem',
                    fontSize: '1.3rem',
                    fontWeight: 700,
                  }}>
                    📄 {s.template_count}件
                  </span>
                </div>

                {/* 作成日 */}
                <div style={{ fontSize: '1.3rem', color: '#666' }}>
                  {s.created_at ? new Date(s.created_at).toLocaleDateString('ja-JP') : '—'}
                </div>

                {/* 更新日 */}
                <div style={{ fontSize: '1.3rem', color: '#666' }}>
                  {s.updated_at ? new Date(s.updated_at).toLocaleDateString('ja-JP') : '—'}
                </div>

                {/* 作成者 */}
                <div style={{ fontSize: '1.3rem', color: '#666' }}>{s.created_by || '—'}</div>

                {/* 操作 */}
                <div style={{ display: 'flex', gap: '0.6rem' }}>
                  <button
                    onClick={() => router.push(`/dashboard/documents/sets/${s.id}/edit`)}
                    style={{ padding: '0.5rem 1rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    編集
                  </button>
                  <button
                    onClick={() => handleDelete(s.id, s.name)}
                    style={{ padding: '0.5rem 1rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    削除
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {filtered.length > 0 && (
          <div style={{ marginTop: '1.5rem', textAlign: 'right', fontSize: '1.4rem', color: '#999' }}>
            {filtered.length}件のセット
          </div>
        )}
      </div>
    </div>
  )
}
