'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

type SetTemplate = {
  id: number
  order_index: number
  template: {
    id: number
    name: string
    admin_name: string | null
    requires_agreement: boolean
    status: string
  }
}

type DocumentSet = {
  id: number
  name: string
  description: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export default function DocumentSetDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string

  const [set, setSet] = useState<DocumentSet | null>(null)
  const [setTemplates, setSetTemplates] = useState<SetTemplate[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [id])

  async function fetchData() {
    setLoading(true)

    const [setRes, templatesRes] = await Promise.all([
      supabase.from('document_sets').select('*').eq('id', id).single(),
      supabase
        .from('document_set_templates')
        .select('id, order_index, template:template_id(id, name, admin_name, requires_agreement, status)')
        .eq('set_id', id)
        .order('order_index'),
    ])

    if (!setRes.data) {
      router.push('/dashboard/documents/sets')
      return
    }

    setSet(setRes.data)
    setSetTemplates((templatesRes.data || []) as unknown as SetTemplate[])
    setLoading(false)
  }

  async function handleDelete() {
    if (!set) return
    if (!confirm(`「${set.name}」を削除しますか？\nこの操作は元に戻せません。`)) return
    await supabase.from('document_set_templates').delete().eq('set_id', id)
    await supabase.from('document_sets').delete().eq('id', id)
    router.push('/dashboard/documents/sets')
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar />
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  if (!set) return null

  const agreementCount = setTemplates.filter(st => st.template?.requires_agreement).length
  const noticeCount = setTemplates.filter(st => !st.template?.requires_agreement).length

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
              <Link href="/dashboard/documents/sets" style={{ color: '#667eea', textDecoration: 'none' }}>書類セット一覧</Link>
              {' › '}{set.name}
            </div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, color: '#333' }}>{set.name}</h1>
            {set.description && (
              <p style={{ fontSize: '1.4rem', color: '#666', marginTop: '0.5rem' }}>{set.description}</p>
            )}
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={() => router.push(`/dashboard/documents/sets/${id}/edit`)}
              style={{ padding: '1rem 2rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              ✏️ 編集
            </button>
            <button
              onClick={handleDelete}
              style={{ padding: '1rem 2rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              🗑️ 削除
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem', alignItems: 'start' }}>

          {/* 左：テンプレート一覧 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* テンプレート一覧 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>含まれるテンプレート</div>
                <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.85)', background: 'rgba(255,255,255,0.2)', padding: '0.4rem 1rem', borderRadius: '1rem' }}>
                  {setTemplates.length}件
                </div>
              </div>

              {setTemplates.length === 0 ? (
                <div style={{ padding: '4rem', textAlign: 'center', color: '#999', fontSize: '1.5rem' }}>
                  テンプレートが登録されていません
                </div>
              ) : (
                <div style={{ padding: '2rem' }}>
                  {setTemplates.map((st, i) => (
                    <div
                      key={st.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1.5rem',
                        padding: '1.5rem 2rem',
                        marginBottom: '1rem',
                        background: '#f9fafb',
                        borderRadius: '1.2rem',
                        border: '1px solid #e5e7eb',
                      }}
                    >
                      <div style={{
                        width: '3.5rem',
                        height: '3.5rem',
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '1.4rem',
                        fontWeight: 900,
                        flexShrink: 0,
                      }}>
                        {i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <Link
                          href={`/dashboard/documents/templates/${st.template?.id}`}
                          style={{ fontSize: '1.5rem', fontWeight: 600, color: '#667eea', textDecoration: 'none' }}
                          onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                          onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                        >
                          {st.template?.name}
                        </Link>
                        {st.template?.admin_name && (
                          <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.2rem' }}>{st.template.admin_name}</div>
                        )}
                        <div style={{ marginTop: '0.6rem', display: 'flex', gap: '0.6rem' }}>
                          <span style={{
                            padding: '0.3rem 0.8rem',
                            borderRadius: '0.5rem',
                            fontSize: '1.2rem',
                            fontWeight: 600,
                            background: st.template?.requires_agreement ? '#fef3c7' : '#f0fdf4',
                            color: st.template?.requires_agreement ? '#92400e' : '#166534',
                          }}>
                            {st.template?.requires_agreement ? '✍️ 合意必要' : '📧 通知のみ'}
                          </span>
                          <span style={{
                            padding: '0.3rem 0.8rem',
                            borderRadius: '0.5rem',
                            fontSize: '1.2rem',
                            fontWeight: 600,
                            background: st.template?.status === '使用中' ? '#d1fae5' : '#f3f4f6',
                            color: st.template?.status === '使用中' ? '#065f46' : '#6b7280',
                          }}>
                            {st.template?.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 将来の合意依頼送付ボタン（プレースホルダー） */}
            <div style={{
              background: 'white',
              borderRadius: '2rem',
              boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
              padding: '2.5rem',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📨</div>
              <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#333', marginBottom: '0.8rem' }}>
                従業員に送付する
              </div>
              <div style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2rem' }}>
                このセットに含まれる書類を選択した従業員に送付し、合意・確認を依頼できます
              </div>
              <button
                disabled
                style={{
                  padding: '1.2rem 3rem',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '1rem',
                  fontSize: '1.6rem',
                  fontWeight: 'bold',
                  cursor: 'not-allowed',
                  opacity: 0.6,
                }}
              >
                従業員を選択して送付（準備中）
              </button>
            </div>
          </div>

          {/* 右：セット情報 */}
          <div style={{ position: 'sticky', top: '2rem' }}>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>セット情報</div>
              </div>
              <div style={{ padding: '2rem' }}>

                <InfoRow label="セット名" value={set.name} />
                {set.description && <InfoRow label="説明" value={set.description} />}
                <InfoRow label="テンプレート数" value={`${setTemplates.length}件`} />

                {setTemplates.length > 0 && (
                  <div style={{ marginBottom: '1.5rem' }}>
                    <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.5rem' }}>書類の内訳</div>
                    <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
                      {agreementCount > 0 && (
                        <span style={{ padding: '0.4rem 1rem', background: '#fef3c7', color: '#92400e', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>
                          合意 {agreementCount}件
                        </span>
                      )}
                      {noticeCount > 0 && (
                        <span style={{ padding: '0.4rem 1rem', background: '#f0fdf4', color: '#166534', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>
                          通知 {noticeCount}件
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <InfoRow label="作成者" value={set.created_by || '—'} />
                <InfoRow label="作成日" value={new Date(set.created_at).toLocaleDateString('ja-JP')} />
                <InfoRow label="更新日" value={new Date(set.updated_at).toLocaleDateString('ja-JP')} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.3rem' }}>{label}</div>
      <div style={{ fontSize: '1.4rem', color: '#333', fontWeight: 500 }}>{value}</div>
    </div>
  )
}
