'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

type WorkflowRequest = {
  id: number
  type: string
  employee_id: number | null
  employee_name: string | null
  status: string
  request_data: Record<string, string>
  attachment_url: string | null
  created_at: string
  approved_at: string | null
  approved_by: string | null
  rejection_reason: string | null
  is_archived: boolean
}

const WORKFLOW_TYPES = ['住所変更', '扶養追加', '扶養削除', '氏名変更', '通勤経路変更']

const TYPES = [
  { type: '住所変更',    icon: '🏠', desc: '現住所・住民票住所・通勤経路の変更' },
  { type: '扶養追加',    icon: '👨‍👩‍👧', desc: '扶養家族の追加登録' },
  { type: '扶養削除',    icon: '👤', desc: '扶養家族の削除' },
  { type: '氏名変更',    icon: '✍️', desc: '氏名・ヨミガナの変更' },
  { type: '通勤経路変更', icon: '🚃', desc: '通勤経路・交通費の変更' },
]
const STATUS_OPTIONS = ['すべて', '申請中', '再申請中', '承認済み', '差し戻し']

const typeIcon: Record<string, string> = {
  '住所変更': '🏠', '扶養追加': '👨‍👩‍👧', '扶養削除': '👤', '氏名変更': '✍️', '通勤経路変更': '🚃',
}
const statusColor: Record<string, { bg: string; text: string }> = {
  '申請中':  { bg: '#fef3c7', text: '#92400e' },
  '再申請中': { bg: '#fff7ed', text: '#b45309' },
  '承認済み': { bg: '#d1fae5', text: '#065f46' },
  '差し戻し': { bg: '#fee2e2', text: '#991b1b' },
}

const ARCHIVABLE_STATUSES = ['承認済み', '差し戻し']

export default function WorkflowPage() {
  const router = useRouter()
  const [requests, setRequests] = useState<WorkflowRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('すべて')
  const [filterType, setFilterType] = useState('すべて')
  const [showArchived, setShowArchived] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [bulkArchiving, setBulkArchiving] = useState(false)
  const [showBulkConfirm, setShowBulkConfirm] = useState(false)
  const [bulkMode, setBulkMode] = useState<'selected' | 'all'>('selected')

  useEffect(() => { fetchRequests() }, [showArchived])

  async function fetchRequests() {
    setLoading(true)
    const { data } = await supabase
      .from('workflow_requests')
      .select('*')
      .neq('status', '再申請済み')
      .eq('is_archived', showArchived)
      .order('created_at', { ascending: false })
    setRequests(data || [])
    setLoading(false)
  }

  // 選択されたものをアーカイブ
  async function handleArchiveSelected() {
    if (selectedIds.size === 0) return
    setBulkArchiving(true)
    try {
      const ids = Array.from(selectedIds)
      await supabase.from('workflow_requests').update({ is_archived: true }).in('id', ids)
      setSelectedIds(new Set())
      setShowBulkConfirm(false)
      await fetchRequests()
    } catch (err) {
      console.error(err)
      alert('アーカイブに失敗しました')
    } finally {
      setBulkArchiving(false)
    }
  }

  // 選択されたものをアーカイブ解除
  async function handleUnarchiveSelected() {
    if (selectedIds.size === 0) return
    setBulkArchiving(true)
    try {
      const ids = Array.from(selectedIds)
      await supabase.from('workflow_requests').update({ is_archived: false }).in('id', ids)
      setSelectedIds(new Set())
      await fetchRequests()
    } catch (err) {
      console.error(err)
      alert('アーカイブ解除に失敗しました')
    } finally {
      setBulkArchiving(false)
    }
  }

  // 全件一括アーカイブ
  async function handleBulkArchiveAll() {
    setBulkArchiving(true)
    try {
      await supabase
        .from('workflow_requests')
        .update({ is_archived: true })
        .in('status', ARCHIVABLE_STATUSES)
        .eq('is_archived', false)
      setSelectedIds(new Set())
      setShowBulkConfirm(false)
      await fetchRequests()
    } catch (err) {
      console.error(err)
      alert('一括アーカイブに失敗しました')
    } finally {
      setBulkArchiving(false)
    }
  }

  const filtered = requests.filter(r => {
    const matchSearch = !search || (r.employee_name || '').includes(search) || r.type.includes(search)
    const matchStatus = filterStatus === 'すべて' || r.status === filterStatus
    const matchType   = filterType   === 'すべて' || r.type   === filterType
    return matchSearch && matchStatus && matchType
  })

  // チェックボックス操作
  const toggleSelect = (id: number, e: React.MouseEvent) => {
    e.stopPropagation()
    setSelectedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const selectableIds = filtered.filter(r =>
    showArchived ? true : ARCHIVABLE_STATUSES.includes(r.status)
  ).map(r => r.id)

  const allSelected = selectableIds.length > 0 && selectableIds.every(id => selectedIds.has(id))
  const someSelected = selectableIds.some(id => selectedIds.has(id))

  const toggleSelectAll = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(selectableIds))
    }
  }

  const counts = {
    total:    requests.length,
    pending:  requests.filter(r => r.status === '申請中' || r.status === '再申請中').length,
    approved: requests.filter(r => r.status === '承認済み').length,
    rejected: requests.filter(r => r.status === '差し戻し').length,
  }

  const archivableCount = !showArchived
    ? requests.filter(r => ARCHIVABLE_STATUSES.includes(r.status)).length
    : 0

  const inp: React.CSSProperties = {
    width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem',
    border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box',
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333', margin: '0 0 0.4rem' }}>ワークフロー管理</h1>
            <p style={{ fontSize: '1.4rem', color: '#666', margin: 0 }}>従業員からの各種変更申請を管理します</p>
          </div>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {/* 全件一括アーカイブ */}
            {!showArchived && archivableCount > 0 && (
              <button
                onClick={() => { setBulkMode('all'); setShowBulkConfirm(true) }}
                style={{ padding: '1rem 1.8rem', background: '#f3f4f6', color: '#6b7280', border: '2px solid #d1d5db', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem' }}
              >
                📦 全件アーカイブ（{archivableCount}件）
              </button>
            )}
            {/* アーカイブ表示切替 */}
            <button
              onClick={() => { setShowArchived(v => !v); setSearch(''); setFilterStatus('すべて'); setFilterType('すべて'); setSelectedIds(new Set()) }}
              style={{ padding: '1rem 1.8rem', background: showArchived ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : 'white', color: showArchived ? 'white' : '#667eea', border: '2px solid #667eea', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.6rem' }}
            >
              {showArchived ? '← 通常表示に戻る' : '📂 アーカイブを見る'}
            </button>
          </div>
        </div>

        {/* アーカイブモードバナー */}
        {showArchived && (
          <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '1.5rem 2.5rem', borderRadius: '1.5rem', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '1.2rem', boxShadow: '0 4px 15px rgba(102,126,234,0.3)' }}>
            <span style={{ fontSize: '2rem' }}>📂</span>
            <div>
              <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>アーカイブ表示中</div>
              <div style={{ fontSize: '1.3rem', opacity: 0.9 }}>アーカイブ済みの申請を表示しています。チェックして「アーカイブ解除」で通常ビューに戻せます。</div>
            </div>
          </div>
        )}

        {/* 申請窓口（通常ビューのみ） */}
        {!showArchived && (
          <div style={{ background: 'white', borderRadius: '2rem', padding: '2.5rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#333', marginBottom: '1.8rem' }}>申請窓口</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1.5rem' }}>
              {TYPES.map(t => (
                <button key={t.type} onClick={() => router.push(`/dashboard/workflow/new?type=${encodeURIComponent(t.type)}`)}
                  style={{ padding: '2rem', background: 'linear-gradient(135deg, #f8f9ff 0%, #f0f0ff 100%)', border: '2px solid #c7d2fe', borderRadius: '1.5rem', cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s' }}
                  onMouseEnter={e => { e.currentTarget.style.background = 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'; e.currentTarget.style.border = '2px solid #667eea'; Array.from(e.currentTarget.children).forEach((c: Element) => { (c as HTMLElement).style.color = 'white' }) }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'linear-gradient(135deg, #f8f9ff 0%, #f0f0ff 100%)'; e.currentTarget.style.border = '2px solid #c7d2fe'; Array.from(e.currentTarget.children).forEach((c: Element) => { (c as HTMLElement).style.color = '' }) }}
                >
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.8rem' }}>{t.icon}</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#333', marginBottom: '0.4rem' }}>{t.type}</div>
                  <div style={{ fontSize: '1.2rem', color: '#666' }}>{t.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* サマリーカード */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2rem', marginBottom: '3rem' }}>
          {[
            { label: showArchived ? 'アーカイブ総数' : '総申請数', value: counts.total,    color: '#667eea', icon: showArchived ? '📂' : '📋' },
            { label: '申請中',   value: counts.pending,  color: '#f59e0b', icon: '⏳' },
            { label: '承認済み', value: counts.approved, color: '#10b981', icon: '✅' },
            { label: '差し戻し', value: counts.rejected, color: '#ef4444', icon: '🔄' },
          ].map(c => (
            <div key={c.label} style={{ background: 'white', padding: '2rem 2.5rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.8rem' }}>{c.icon}</div>
              <div style={{ fontSize: '1.3rem', color: '#999', fontWeight: 600, marginBottom: '0.5rem' }}>{c.label}</div>
              <div style={{ fontSize: '3.2rem', fontWeight: 900, color: c.color }}>{c.value}</div>
            </div>
          ))}
        </div>

        {/* フィルター */}
        <div style={{ background: 'white', padding: '2rem 2.5rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '1.5rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#666', marginBottom: '0.6rem' }}>検索</label>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="従業員名・申請タイプで検索" style={inp} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#666', marginBottom: '0.6rem' }}>ステータス</label>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={inp}>
                {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#666', marginBottom: '0.6rem' }}>申請タイプ</label>
              <select value={filterType} onChange={e => setFilterType(e.target.value)} style={inp}>
                <option>すべて</option>
                {WORKFLOW_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* 選択中ツールバー */}
        {someSelected && (
          <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.4rem 2.5rem', borderRadius: '1.5rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 4px 15px rgba(102,126,234,0.3)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
              <span style={{ color: 'white', fontSize: '1.6rem', fontWeight: 800 }}>
                {selectedIds.size}件選択中
              </span>
              <button
                onClick={e => { e.stopPropagation(); setSelectedIds(new Set()) }}
                style={{ background: 'rgba(255,255,255,0.2)', color: 'white', border: 'none', borderRadius: '0.6rem', padding: '0.4rem 1rem', fontSize: '1.3rem', cursor: 'pointer', fontWeight: 600 }}
              >
                選択解除
              </button>
            </div>
            {showArchived ? (
              <button
                onClick={handleUnarchiveSelected}
                disabled={bulkArchiving}
                style={{ padding: '1rem 2.5rem', background: 'white', color: '#667eea', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 800, cursor: bulkArchiving ? 'not-allowed' : 'pointer' }}
              >
                {bulkArchiving ? '処理中...' : `↩ ${selectedIds.size}件のアーカイブを解除`}
              </button>
            ) : (
              <button
                onClick={() => { setBulkMode('selected'); setShowBulkConfirm(true) }}
                disabled={bulkArchiving}
                style={{ padding: '1rem 2.5rem', background: 'white', color: '#667eea', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 800, cursor: bulkArchiving ? 'not-allowed' : 'pointer' }}
              >
                {bulkArchiving ? '処理中...' : `📦 ${selectedIds.size}件をアーカイブ`}
              </button>
            )}
          </div>
        )}

        {/* 一覧ヘッダー（全選択チェック） */}
        {!loading && filtered.length > 0 && selectableIds.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', padding: '0.8rem 2rem', marginBottom: '0.8rem' }}>
            <div onClick={toggleSelectAll} style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer', userSelect: 'none' }}>
              <div style={{
                width: '2rem', height: '2rem', border: `2px solid ${allSelected ? '#667eea' : '#d1d5db'}`,
                borderRadius: '0.4rem', background: allSelected ? '#667eea' : 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.15s'
              }}>
                {allSelected && <span style={{ color: 'white', fontSize: '1.2rem', lineHeight: 1 }}>✓</span>}
                {!allSelected && someSelected && <span style={{ color: '#667eea', fontSize: '1.4rem', lineHeight: 1 }}>—</span>}
              </div>
              <span style={{ fontSize: '1.4rem', color: '#666', fontWeight: 600 }}>
                {allSelected ? 'すべて選択解除' : `${showArchived ? 'すべて' : '処理済みを'}すべて選択`}（{selectableIds.length}件）
              </span>
            </div>
          </div>
        )}

        {/* 一覧 */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '4rem', fontSize: '1.6rem', color: '#666' }}>読み込み中...</div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '4rem', fontSize: '1.6rem', color: '#999' }}>
            {requests.length === 0
              ? showArchived ? 'アーカイブされた申請はありません' : '申請はまだありません。「＋ 新規申請」から申請を作成してください。'
              : '条件に一致する申請が見つかりません'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {filtered.map(r => {
              const sc = statusColor[r.status] || { bg: '#f3f4f6', text: '#374151' }
              const isSelectable = showArchived ? true : ARCHIVABLE_STATUSES.includes(r.status)
              const isSelected = selectedIds.has(r.id)
              return (
                <div
                  key={r.id}
                  onClick={() => router.push(`/dashboard/workflow/${r.id}`)}
                  style={{
                    background: isSelected ? '#eef2ff' : (showArchived ? '#fafafa' : 'white'),
                    padding: '2rem 2.5rem', borderRadius: '1.5rem',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
                    display: 'flex', alignItems: 'center', gap: '2rem',
                    cursor: 'pointer',
                    border: isSelected ? '2px solid #667eea' : `2px solid ${showArchived ? '#e5e7eb' : 'transparent'}`,
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={e => { if (!isSelected) e.currentTarget.style.border = '2px solid #a5b4fc' }}
                  onMouseLeave={e => { if (!isSelected) e.currentTarget.style.border = `2px solid ${showArchived ? '#e5e7eb' : 'transparent'}` }}
                >
                  {/* チェックボックス */}
                  {isSelectable && (
                    <div
                      onClick={e => toggleSelect(r.id, e)}
                      style={{
                        width: '2.2rem', height: '2.2rem', flexShrink: 0,
                        border: `2px solid ${isSelected ? '#667eea' : '#d1d5db'}`,
                        borderRadius: '0.5rem',
                        background: isSelected ? '#667eea' : 'white',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', transition: 'all 0.15s',
                      }}
                    >
                      {isSelected && <span style={{ color: 'white', fontSize: '1.4rem', lineHeight: 1, fontWeight: 900 }}>✓</span>}
                    </div>
                  )}
                  {!isSelectable && (
                    <div style={{ width: '2.2rem', height: '2.2rem', flexShrink: 0 }} />
                  )}

                  <div style={{ width: '5rem', height: '5rem', background: showArchived ? 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', borderRadius: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.4rem', flexShrink: 0 }}>
                    {showArchived ? '📂' : (typeIcon[r.type] || '📋')}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '1.8rem', fontWeight: 700, color: showArchived ? '#9ca3af' : '#333' }}>{r.type}</span>
                      <span style={{ padding: '0.3rem 0.9rem', background: sc.bg, color: sc.text, borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 700 }}>{r.status}</span>
                      {showArchived && <span style={{ padding: '0.3rem 0.9rem', background: '#f3f4f6', color: '#9ca3af', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 700 }}>📂 アーカイブ済</span>}
                    </div>
                    <div style={{ fontSize: '1.4rem', color: '#666' }}>
                      👤 {r.employee_name || '（名前なし）'}
                      <span style={{ margin: '0 1rem', color: '#ddd' }}>|</span>
                      📅 申請日: {new Date(r.created_at).toLocaleDateString('ja-JP')}
                      {r.approved_at && <><span style={{ margin: '0 1rem', color: '#ddd' }}>|</span>承認日: {new Date(r.approved_at).toLocaleDateString('ja-JP')}</>}
                    </div>
                  </div>
                  <div style={{ color: '#667eea', fontSize: '2rem', flexShrink: 0 }}>›</div>
                </div>
              )
            })}
          </div>
        )}
        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '1.4rem', color: '#999' }}>{filtered.length}件表示</div>

        {/* 確認モーダル */}
        {showBulkConfirm && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
            <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', maxWidth: '480px', width: '90%', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }}>
              <div style={{ fontSize: '3rem', textAlign: 'center', marginBottom: '1.5rem' }}>📦</div>
              <h2 style={{ fontSize: '2rem', fontWeight: 800, color: '#333', textAlign: 'center', marginBottom: '1rem' }}>アーカイブの確認</h2>
              <p style={{ fontSize: '1.5rem', color: '#666', textAlign: 'center', marginBottom: '0.8rem', lineHeight: 1.7 }}>
                {bulkMode === 'selected'
                  ? <><strong style={{ color: '#667eea' }}>{selectedIds.size}件</strong> の選択した申請をアーカイブします。</>
                  : <>承認済み・差し戻し済みの申請 <strong style={{ color: '#667eea' }}>{archivableCount}件</strong> をすべてアーカイブします。</>
                }
              </p>
              <p style={{ fontSize: '1.3rem', color: '#999', textAlign: 'center', marginBottom: '2.5rem' }}>
                アーカイブ後も「アーカイブを見る」から確認・復元できます。
              </p>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={() => setShowBulkConfirm(false)} style={{ flex: 1, padding: '1.2rem', background: '#f3f4f6', color: '#555', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>
                  キャンセル
                </button>
                <button
                  onClick={bulkMode === 'selected' ? handleArchiveSelected : handleBulkArchiveAll}
                  disabled={bulkArchiving}
                  style={{ flex: 1, padding: '1.2rem', background: bulkArchiving ? '#9ca3af' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: bulkArchiving ? 'not-allowed' : 'pointer' }}
                >
                  {bulkArchiving ? '処理中...' : 'アーカイブする'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
