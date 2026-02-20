'use client'

import { useState } from 'react'
import Link from 'next/link'

// サンプル書類データ
const sampleDocuments = [
  { id: 1, title: '労働条件通知書_山田太郎', type: '労働条件通知書', employee: '山田太郎', status: '承認済み', createdDate: '2024-01-15', updatedDate: '2024-01-16', fileSize: '245KB' },
  { id: 2, title: '給与辞令_佐藤花子', type: '給与辞令', employee: '佐藤花子', status: '承認待ち', createdDate: '2024-01-20', updatedDate: '2024-01-20', fileSize: '189KB' },
  { id: 3, title: '雇用契約書_鈴木一郎', type: '雇用契約書', employee: '鈴木一郎', status: '承認済み', createdDate: '2024-01-10', updatedDate: '2024-01-12', fileSize: '312KB' },
  { id: 4, title: '身元保証書_田中美咲', type: '身元保証書', employee: '田中美咲', status: '下書き', createdDate: '2024-01-25', updatedDate: '2024-01-25', fileSize: '156KB' },
  { id: 5, title: '秘密保持契約書_高橋健太', type: '秘密保持契約書', employee: '高橋健太', status: '承認済み', createdDate: '2024-01-18', updatedDate: '2024-01-19', fileSize: '278KB' },
]

// 書類タイプ
const documentTypes = ['労働条件通知書', '給与辞令', '雇用契約書', '身元保証書', '秘密保持契約書', '退職届']

// ステータス
const statusOptions = ['すべて', '下書き', '承認待ち', '承認済み', '差し戻し']

export default function DocumentsPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('すべて')
  const [filterType, setFilterType] = useState('すべて')
  const [showCreateModal, setShowCreateModal] = useState(false)

  // フィルタリング
  const filteredDocuments = sampleDocuments.filter(doc => {
    const matchesSearch = doc.title.includes(searchTerm) || doc.employee.includes(searchTerm)
    const matchesStatus = filterStatus === 'すべて' || doc.status === filterStatus
    const matchesType = filterType === 'すべて' || doc.type === filterType
    return matchesSearch && matchesStatus && matchesType
  })

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      {/* サイドバー */}
      <Sidebar />

      {/* メインコンテンツ */}
      <div style={{ flex: 1, padding: '3rem' }}>
        {/* ヘッダー */}
        <div style={{
          background: 'white',
          padding: '2rem 3rem',
          borderRadius: '2rem',
          marginBottom: '3rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <h1 style={{
            fontSize: '3rem',
            fontWeight: 900,
            color: '#333',
          }}>
            書類管理
          </h1>
          
          <Link href="/dashboard" style={{
            padding: '1rem 2rem',
            background: '#e5e7eb',
            color: '#333',
            borderRadius: '1rem',
            textDecoration: 'none',
            fontSize: '1.4rem',
            fontWeight: 'bold',
          }}>
            ← 戻る
          </Link>
        </div>

        {/* 統計カード */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '2rem',
          marginBottom: '3rem',
        }}>
          <StatCard icon="📄" title="総書類数" value={sampleDocuments.length} color="#667eea" />
          <StatCard icon="⏳" title="承認待ち" value={sampleDocuments.filter(d => d.status === '承認待ち').length} color="#f59e0b" />
          <StatCard icon="✅" title="承認済み" value={sampleDocuments.filter(d => d.status === '承認済み').length} color="#10b981" />
          <StatCard icon="📝" title="下書き" value={sampleDocuments.filter(d => d.status === '下書き').length} color="#6b7280" />
        </div>

        {/* 検索・フィルタエリア */}
        <div style={{
          background: 'white',
          padding: '2.5rem',
          borderRadius: '2rem',
          marginBottom: '2rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr 1fr auto',
            gap: '1.5rem',
            alignItems: 'end',
          }}>
            {/* 検索ボックス */}
            <div>
              <label style={{
                display: 'block',
                fontSize: '1.4rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.8rem',
              }}>
                検索
              </label>
              <input
                type="text"
                placeholder="書類名または従業員名で検索"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  width: '100%',
                  padding: '1.2rem 1.5rem',
                  fontSize: '1.6rem',
                  border: '2px solid #e5e7eb',
                  borderRadius: '1rem',
                  outline: 'none',
                }}
              />
            </div>

            {/* ステータスフィルタ */}
            <div>
              <label style={{
                display: 'block',
                fontSize: '1.4rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.8rem',
              }}>
                ステータス
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{
                  width: '100%',
                  padding: '1.2rem 1.5rem',
                  fontSize: '1.6rem',
                  border: '2px solid #e5e7eb',
                  borderRadius: '1rem',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {statusOptions.map(status => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </div>

            {/* 書類タイプフィルタ */}
            <div>
              <label style={{
                display: 'block',
                fontSize: '1.4rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.8rem',
              }}>
                書類タイプ
              </label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                style={{
                  width: '100%',
                  padding: '1.2rem 1.5rem',
                  fontSize: '1.6rem',
                  border: '2px solid #e5e7eb',
                  borderRadius: '1rem',
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option>すべて</option>
                {documentTypes.map(type => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </div>

            {/* 新規作成ボタン */}
            <button
              onClick={() => setShowCreateModal(true)}
              style={{
                padding: '1.2rem 2.5rem',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '1rem',
                fontSize: '1.6rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
                transition: 'all 0.3s ease',
                whiteSpace: 'nowrap',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-3px)';
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(102, 126, 234, 0.5)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 15px rgba(102, 126, 234, 0.4)';
              }}
            >
              ＋ 新規作成
            </button>
          </div>
        </div>

        {/* 書類一覧 */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(350px, 1fr))',
          gap: '2rem',
        }}>
          {filteredDocuments.map(doc => (
            <DocumentCard key={doc.id} document={doc} />
          ))}
        </div>

        {/* 検索結果の件数表示 */}
        <div style={{
          marginTop: '2rem',
          textAlign: 'center',
          fontSize: '1.6rem',
          color: '#666',
          fontWeight: 600,
        }}>
          {filteredDocuments.length}件の書類が見つかりました
        </div>
      </div>

      {/* 新規作成モーダル */}
      {showCreateModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}
        onClick={() => setShowCreateModal(false)}>
          <div style={{
            background: 'white',
            padding: '3rem',
            borderRadius: '2rem',
            maxWidth: '700px',
            width: '90%',
          }}
          onClick={(e) => e.stopPropagation()}>
            <h2 style={{
              fontSize: '2.5rem',
              fontWeight: 900,
              marginBottom: '2rem',
              color: '#333',
            }}>
              新規書類作成
            </h2>
            
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '1.5rem',
              marginBottom: '2rem',
            }}>
              {documentTypes.map(type => (
                <button
                  key={type}
                  style={{
                    padding: '2rem',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '1.5rem',
                    fontSize: '1.6rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.05)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                  onClick={() => {
                    alert(`${type}を作成します`);
                    setShowCreateModal(false);
                  }}
                >
                  📄 {type}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowCreateModal(false)}
              style={{
                width: '100%',
                padding: '1rem 2rem',
                background: '#e5e7eb',
                color: '#333',
                border: 'none',
                borderRadius: '1rem',
                fontSize: '1.6rem',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              キャンセル
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// 統計カードコンポーネント
function StatCard({ icon, title, value, color }: { icon: string; title: string; value: number; color: string }) {
  return (
    <div style={{
      background: 'white',
      padding: '2rem',
      borderRadius: '1.5rem',
      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
      transition: 'all 0.3s ease',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-5px)';
      e.currentTarget.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.1)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = '0 2px 10px rgba(0, 0, 0, 0.05)';
    }}>
      <div style={{ fontSize: '2.5rem', marginBottom: '0.8rem' }}>{icon}</div>
      <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.5rem', fontWeight: 600 }}>
        {title}
      </div>
      <div style={{ fontSize: '3rem', fontWeight: 900, color: color }}>
        {value}
      </div>
    </div>
  )
}

// 書類カードコンポーネント
function DocumentCard({ document }: { document: any }) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case '承認済み': return { bg: '#d1fae5', text: '#065f46' }
      case '承認待ち': return { bg: '#fef3c7', text: '#92400e' }
      case '下書き': return { bg: '#f3f4f6', text: '#374151' }
      case '差し戻し': return { bg: '#fee2e2', text: '#991b1b' }
      default: return { bg: '#f3f4f6', text: '#374151' }
    }
  }

  const statusColor = getStatusColor(document.status)

  return (
    <div style={{
      background: 'white',
      padding: '2rem',
      borderRadius: '1.5rem',
      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
      transition: 'all 0.3s ease',
      cursor: 'pointer',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.transform = 'translateY(-5px)';
      e.currentTarget.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.15)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.transform = 'translateY(0)';
      e.currentTarget.style.boxShadow = '0 2px 10px rgba(0, 0, 0, 0.05)';
    }}>
      {/* アイコンとステータス */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'start',
        marginBottom: '1.5rem',
      }}>
        <div style={{ fontSize: '3rem' }}>📄</div>
        <span style={{
          padding: '0.5rem 1.2rem',
          background: statusColor.bg,
          color: statusColor.text,
          borderRadius: '0.8rem',
          fontSize: '1.2rem',
          fontWeight: 'bold',
        }}>
          {document.status}
        </span>
      </div>

      {/* 書類タイトル */}
      <h3 style={{
        fontSize: '1.8rem',
        fontWeight: 'bold',
        color: '#333',
        marginBottom: '1rem',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}>
        {document.title}
      </h3>

      {/* 書類タイプと従業員 */}
      <div style={{
        display: 'flex',
        gap: '1rem',
        marginBottom: '1.5rem',
        flexWrap: 'wrap',
      }}>
        <span style={{
          padding: '0.4rem 1rem',
          background: '#e0e7ff',
          color: '#3730a3',
          borderRadius: '0.6rem',
          fontSize: '1.2rem',
          fontWeight: 600,
        }}>
          {document.type}
        </span>
        <span style={{
          padding: '0.4rem 1rem',
          background: '#fce7f3',
          color: '#9f1239',
          borderRadius: '0.6rem',
          fontSize: '1.2rem',
          fontWeight: 600,
        }}>
          👤 {document.employee}
        </span>
      </div>

      {/* 詳細情報 */}
      <div style={{
        fontSize: '1.3rem',
        color: '#666',
        marginBottom: '1.5rem',
      }}>
        <div style={{ marginBottom: '0.5rem' }}>
          📅 作成: {document.createdDate}
        </div>
        <div style={{ marginBottom: '0.5rem' }}>
          🔄 更新: {document.updatedDate}
        </div>
        <div>
          💾 サイズ: {document.fileSize}
        </div>
      </div>

      {/* アクションボタン */}
      <div style={{
        display: 'flex',
        gap: '0.8rem',
      }}>
        <button style={{
          flex: 1,
          padding: '1rem',
          background: '#667eea',
          color: 'white',
          border: 'none',
          borderRadius: '0.8rem',
          fontSize: '1.4rem',
          fontWeight: 'bold',
          cursor: 'pointer',
        }}>
          プレビュー
        </button>
        <button style={{
          flex: 1,
          padding: '1rem',
          background: '#10b981',
          color: 'white',
          border: 'none',
          borderRadius: '0.8rem',
          fontSize: '1.4rem',
          fontWeight: 'bold',
          cursor: 'pointer',
        }}>
          ダウンロード
        </button>
      </div>
    </div>
  )
}

// サイドバーコンポーネント
function Sidebar() {
  return (
    <div style={{
      width: '320px',
      background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)',
      color: 'white',
      padding: '2rem 1rem',
    }}>
      <div style={{
        marginBottom: '3rem',
        paddingBottom: '2rem',
        borderBottom: '2px solid rgba(255, 255, 255, 0.2)',
      }}>
        <h2 style={{
          fontSize: '2rem',
          fontWeight: 900,
          textAlign: 'center',
        }}>
          HR System
        </h2>
      </div>

      <nav>
        <MenuItem href="/dashboard" icon="🏠" label="ダッシュボード" />
        <MenuItem href="/dashboard/employees" icon="👥" label="従業員管理" />
        <MenuItem href="/dashboard/documents" icon="📄" label="書類管理" active />
        <MenuItem href="/dashboard/workflow" icon="✅" label="ワークフロー" />
        <MenuItem href="/dashboard/mynumber" icon="🔒" label="マイナンバー" />
        <MenuItem href="/dashboard/settings" icon="⚙️" label="設定" />
      </nav>
    </div>
  )
}

function MenuItem({ href, icon, label, active }: { href: string; icon: string; label: string; active?: boolean }) {
  return (
    <Link
      href={href}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '1.5rem',
        padding: '1.5rem',
        marginBottom: '1rem',
        borderRadius: '1.5rem',
        textDecoration: 'none',
        color: 'white',
        fontSize: '1.6rem',
        fontWeight: 600,
        background: active ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.1)',
        transition: 'all 0.3s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)';
        e.currentTarget.style.transform = 'translateX(5px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = active ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.1)';
        e.currentTarget.style.transform = 'translateX(0)';
      }}
    >
      <span style={{ fontSize: '2rem' }}>{icon}</span>
      <span>{label}</span>
    </Link>
  )
}