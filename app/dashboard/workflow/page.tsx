'use client'

import { useState } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'

const sampleWorkflows = [
  { id: 1, title: '休暇申請 - 山田太郎', type: '休暇申請', applicant: '山田太郎', status: '承認待ち', createdDate: '2024-02-15', department: '営業部', priority: '通常' },
  { id: 2, title: '経費精算 - 佐藤花子', type: '経費精算', applicant: '佐藤花子', status: '承認済み', createdDate: '2024-02-14', department: '人事部', priority: '通常' },
  { id: 3, title: '休暇申請 - 鈴木一郎', type: '休暇申請', applicant: '鈴木一郎', status: '差し戻し', createdDate: '2024-02-13', department: '開発部', priority: '通常' },
  { id: 4, title: '備品購入申請 - 田中美咲', type: '備品購入', applicant: '田中美咲', status: '承認待ち', createdDate: '2024-02-16', department: '経理部', priority: '緊急' },
  { id: 5, title: '出張申請 - 高橋健太', type: '出張申請', applicant: '高橋健太', status: '承認待ち', createdDate: '2024-02-15', department: '営業部', priority: '通常' },
  { id: 6, title: '残業申請 - 伊藤雅子', type: '残業申請', applicant: '伊藤雅子', status: '承認済み', createdDate: '2024-02-12', department: '人事部', priority: '通常' },
]

const workflowTypes = ['休暇申請', '経費精算', '備品購入', '出張申請', '残業申請', '採用申請']
const statusOptions = ['すべて', '承認待ち', '承認済み', '差し戻し', '却下']

export default function WorkflowPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('すべて')
  const [filterType, setFilterType] = useState('すべて')
  const [showCreateModal, setShowCreateModal] = useState(false)

  const filteredWorkflows = sampleWorkflows.filter(wf => {
    const matchesSearch = wf.title.includes(searchTerm) || wf.applicant.includes(searchTerm)
    const matchesStatus = filterStatus === 'すべて' || wf.status === filterStatus
    const matchesType = filterType === 'すべて' || wf.type === filterType
    return matchesSearch && matchesStatus && matchesType
  })

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem' }}>
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>ワークフロー管理</h1>
          <Link href="/dashboard" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 戻る</Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '2rem', marginBottom: '3rem' }}>
          {[
            { icon: '📋', title: '総申請数', value: sampleWorkflows.length, color: '#667eea' },
            { icon: '⏳', title: '承認待ち', value: sampleWorkflows.filter(w => w.status === '承認待ち').length, color: '#f59e0b' },
            { icon: '✅', title: '承認済み', value: sampleWorkflows.filter(w => w.status === '承認済み').length, color: '#10b981' },
            { icon: '🔄', title: '差し戻し', value: sampleWorkflows.filter(w => w.status === '差し戻し').length, color: '#ef4444' },
          ].map(card => (
            <div key={card.title} style={{ background: 'white', padding: '2rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.8rem' }}>{card.icon}</div>
              <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.5rem', fontWeight: 600 }}>{card.title}</div>
              <div style={{ fontSize: '3rem', fontWeight: 900, color: card.color }}>{card.value}</div>
            </div>
          ))}
        </div>

        <div style={{ background: 'white', padding: '2.5rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '1.5rem', alignItems: 'end' }}>
            <div>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#666', marginBottom: '0.8rem' }}>検索</label>
              <input type="text" placeholder="タイトルまたは申請者名で検索" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#666', marginBottom: '0.8rem' }}>ステータス</label>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', cursor: 'pointer' }}>
                {statusOptions.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#666', marginBottom: '0.8rem' }}>申請タイプ</label>
              <select value={filterType} onChange={e => setFilterType(e.target.value)} style={{ width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', cursor: 'pointer' }}>
                <option>すべて</option>
                {workflowTypes.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <button onClick={() => setShowCreateModal(true)} style={{ padding: '1.2rem 2.5rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>
              ＋ 新規申請
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))', gap: '2rem' }}>
          {filteredWorkflows.map(wf => {
            const statusColors: Record<string, { bg: string; text: string }> = {
              '承認済み': { bg: '#d1fae5', text: '#065f46' },
              '承認待ち': { bg: '#fef3c7', text: '#92400e' },
              '差し戻し': { bg: '#fee2e2', text: '#991b1b' },
              '却下': { bg: '#f3f4f6', text: '#374151' },
            }
            const sc = statusColors[wf.status] || { bg: '#f3f4f6', text: '#374151' }
            return (
              <div key={wf.id} style={{ background: 'white', padding: '2rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', border: wf.priority === '緊急' ? '2px solid #ef4444' : '2px solid transparent' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '1.5rem' }}>
                  <div style={{ fontSize: '3rem' }}>📋</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
                    <span style={{ padding: '0.5rem 1.2rem', background: sc.bg, color: sc.text, borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 'bold' }}>{wf.status}</span>
                    {wf.priority === '緊急' && <span style={{ padding: '0.5rem 1.2rem', background: '#fee2e2', color: '#991b1b', borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 'bold' }}>🔥 緊急</span>}
                  </div>
                </div>
                <h3 style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#333', marginBottom: '1rem' }}>{wf.title}</h3>
                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                  <span style={{ padding: '0.4rem 1rem', background: '#e0e7ff', color: '#3730a3', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>{wf.type}</span>
                  <span style={{ padding: '0.4rem 1rem', background: '#fce7f3', color: '#9f1239', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>👤 {wf.applicant}</span>
                  <span style={{ padding: '0.4rem 1rem', background: '#f0fdf4', color: '#166534', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 600 }}>🏢 {wf.department}</span>
                </div>
                <div style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1.5rem' }}>📅 申請日: {wf.createdDate}</div>
                <div style={{ display: 'flex', gap: '0.8rem' }}>
                  <button style={{ flex: 1, padding: '1rem', background: '#667eea', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>詳細</button>
                  {wf.status === '承認待ち' && <>
                    <button style={{ flex: 1, padding: '1rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>承認</button>
                    <button style={{ flex: 1, padding: '1rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>差し戻し</button>
                  </>}
                </div>
              </div>
            )
          })}
        </div>
        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '1.6rem', color: '#666', fontWeight: 600 }}>{filteredWorkflows.length}件の申請が見つかりました</div>
      </div>

      {showCreateModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={() => setShowCreateModal(false)}>
          <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', maxWidth: '700px', width: '90%' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontSize: '2.5rem', fontWeight: 900, marginBottom: '2rem', color: '#333' }}>新規申請作成</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem', marginBottom: '2rem' }}>
              {workflowTypes.map(type => (
                <button key={type} style={{ padding: '2rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1.5rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }} onClick={() => { alert(`${type}を作成します`); setShowCreateModal(false) }}>
                  📋 {type}
                </button>
              ))}
            </div>
            <button onClick={() => setShowCreateModal(false)} style={{ width: '100%', padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
          </div>
        </div>
      )}
    </div>
  )
}