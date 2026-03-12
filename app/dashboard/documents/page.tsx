'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

const DOC_TABS = [
  { label: '依頼一覧', href: '/dashboard/documents' },
  { label: '書類テンプレート', href: '/dashboard/documents/templates' },
  { label: '書類セット', href: '/dashboard/documents/sets' },
]

type Document = {
  id: number
  title: string
  type: string
  employee_id: number | null
  employee_name: string | null
  status: string
  file_path: string | null
  file_size: string | null
  created_date: string
  updated_date: string
  created_at: string
  notes: string | null
  created_by: string | null
  approved_by: string | null
  rejected_reason: string | null
}

const documentTypes = ['労働条件通知書', '給与辞令', '雇用契約書', '身元保証書', '秘密保持契約書', '退職届']
const statusOptions = ['すべて', '下書き', '合意待ち', '合意済み', '承認待ち', '承認済み', '差し戻し']

export default function DocumentsPage() {
  const router = useRouter()
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('すべて')
  const [filterType, setFilterType] = useState('すべて')

  useEffect(() => {
    fetchDocuments()
  }, [])

  async function fetchDocuments() {
    setLoading(true)
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Error fetching documents:', error)
    } else {
      setDocuments(data || [])
    }
    setLoading(false)
  }

  const filteredDocuments = documents.filter(doc => {
    const matchesSearch =
      doc.title.includes(searchTerm) ||
      (doc.employee_name || '').includes(searchTerm)
    const matchesStatus = filterStatus === 'すべて' || doc.status === filterStatus
    const matchesType = filterType === 'すべて' || doc.type === filterType
    return matchesSearch && matchesStatus && matchesType
  })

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
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>依頼一覧</h1>
          <button
            onClick={() => router.push('/dashboard/documents/new')}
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
            ＋ 新規作成
          </button>
        </div>

        {/* サブナビ */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem' }}>
          {DOC_TABS.map(tab => {
            const active = tab.href === '/dashboard/documents'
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

        {/* 統計カード */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '2rem',
          marginBottom: '3rem',
        }}>
          <StatCard icon="📄" title="総書類数" value={documents.length} color="#667eea" />
          <StatCard icon="⏳" title="合意待ち" value={documents.filter(d => d.status === '合意待ち' || d.status === '承認待ち').length} color="#f59e0b" />
          <StatCard icon="✅" title="合意済み" value={documents.filter(d => d.status === '合意済み' || d.status === '承認済み').length} color="#10b981" />
          <StatCard icon="📝" title="下書き" value={documents.filter(d => d.status === '下書き').length} color="#6b7280" />
        </div>

        {/* 検索・フィルタ */}
        <div style={{
          background: 'white',
          padding: '2.5rem',
          borderRadius: '2rem',
          marginBottom: '2rem',
          boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
        }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#666', marginBottom: '0.8rem' }}>検索</label>
              <input
                type="text"
                placeholder="書類名または従業員名で検索"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#666', marginBottom: '0.8rem' }}>ステータス</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none' }}
              >
                {statusOptions.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#666', marginBottom: '0.8rem' }}>書類タイプ</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none' }}
              >
                <option>すべて</option>
                {documentTypes.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* 書類一覧 */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '5rem', fontSize: '1.8rem', color: '#666' }}>
            読み込み中...
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div style={{
            background: 'white',
            borderRadius: '2rem',
            padding: '6rem',
            textAlign: 'center',
            boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
          }}>
            <div style={{ fontSize: '5rem', marginBottom: '1.5rem' }}>📄</div>
            <div style={{ fontSize: '1.8rem', color: '#666', fontWeight: 600 }}>
              {documents.length === 0 ? '書類がまだ登録されていません' : '条件に一致する書類がありません'}
            </div>
            {documents.length === 0 && (
              <button
                onClick={() => router.push('/dashboard/documents/new')}
                style={{
                  marginTop: '2rem',
                  padding: '1.2rem 3rem',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '1rem',
                  fontSize: '1.6rem',
                  fontWeight: 'bold',
                  cursor: 'pointer',
                }}
              >
                最初の書類を作成する
              </button>
            )}
          </div>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))', gap: '2rem' }}>
              {filteredDocuments.map(doc => (
                <DocumentCard key={doc.id} document={doc} />
              ))}
            </div>
            <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '1.6rem', color: '#666', fontWeight: 600 }}>
              {filteredDocuments.length}件 / 全{documents.length}件
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function StatCard({ icon, title, value, color }: { icon: string; title: string; value: number; color: string }) {
  return (
    <div style={{
      background: 'white',
      padding: '2rem',
      borderRadius: '1.5rem',
      boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
      transition: 'all 0.3s ease',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-5px)'
      e.currentTarget.style.boxShadow = '0 10px 30px rgba(0,0,0,0.1)'
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)'
      e.currentTarget.style.boxShadow = '0 2px 10px rgba(0,0,0,0.05)'
    }}>
      <div style={{ fontSize: '2.5rem', marginBottom: '0.8rem' }}>{icon}</div>
      <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.5rem', fontWeight: 600 }}>{title}</div>
      <div style={{ fontSize: '3rem', fontWeight: 900, color }}>{value}</div>
    </div>
  )
}

function DocumentCard({ document: doc }: { document: Document }) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case '合意済み':
      case '承認済み': return { bg: '#d1fae5', text: '#065f46' }
      case '合意待ち':
      case '承認待ち': return { bg: '#fef3c7', text: '#92400e' }
      case '下書き': return { bg: '#f3f4f6', text: '#374151' }
      case '差し戻し': return { bg: '#fee2e2', text: '#991b1b' }
      default: return { bg: '#f3f4f6', text: '#374151' }
    }
  }
  const statusColor = getStatusColor(doc.status)

  return (
    <Link href={`/dashboard/documents/${doc.id}`} style={{ textDecoration: 'none' }}>
      <div style={{
        background: 'white',
        padding: '2rem',
        borderRadius: '1.5rem',
        boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
        transition: 'all 0.3s ease',
        cursor: 'pointer',
        height: '100%',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'translateY(-5px)'
        e.currentTarget.style.boxShadow = '0 10px 30px rgba(0,0,0,0.15)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'translateY(0)'
        e.currentTarget.style.boxShadow = '0 2px 10px rgba(0,0,0,0.05)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '3rem' }}>📄</div>
          <span style={{
            padding: '0.5rem 1.2rem',
            background: statusColor.bg,
            color: statusColor.text,
            borderRadius: '0.8rem',
            fontSize: '1.2rem',
            fontWeight: 'bold',
          }}>
            {doc.status}
          </span>
        </div>

        <h3 style={{
          fontSize: '1.8rem',
          fontWeight: 'bold',
          color: '#333',
          marginBottom: '1rem',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {doc.title}
        </h3>

        <div style={{ display: 'flex', gap: '0.8rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <span style={{ padding: '0.4rem 1rem', background: '#e0e7ff', color: '#3730a3', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>
            {doc.type}
          </span>
          {doc.employee_name && (
            <span style={{ padding: '0.4rem 1rem', background: '#fce7f3', color: '#9f1239', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>
              👤 {doc.employee_name}
            </span>
          )}
        </div>

        <div style={{ fontSize: '1.3rem', color: '#666' }}>
          <div style={{ marginBottom: '0.4rem' }}>📅 作成: {doc.created_date}</div>
          <div>🔄 更新: {doc.updated_date}</div>
          {doc.file_size && <div style={{ marginTop: '0.4rem' }}>💾 {doc.file_size}</div>}
          {doc.file_path && !doc.file_size && <div style={{ marginTop: '0.4rem', color: '#667eea' }}>📎 ファイルあり</div>}
        </div>
      </div>
    </Link>
  )
}
