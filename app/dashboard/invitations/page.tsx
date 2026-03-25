'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import DepartmentHierarchicalSelector from '@/app/components/DepartmentHierarchicalSelector'
import Sidebar from '@/app/components/Sidebar'

interface Invitation {
  id: number
  last_name?: string
  first_name?: string
  email: string
  token: string
  department: string
  department_code?: string
  position: string
  employment_type: string
  location: string
  status: string
  invited_by: string
  invited_at: string
  expires_at: string
  accepted_at?: string
  is_admin?: boolean
  employee_number?: string
}

export default function InvitationsPage() {
  const router = useRouter()
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterRole, setFilterRole] = useState('all')
  const [sortKey, setSortKey] = useState<string>('invited_at')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')

  const handleSort = (key: string) => {
    if (sortKey === key) setSortOrder(o => o === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortOrder('asc') }
  }
  const [formData, setFormData] = useState({
    last_name: '',
    first_name: '',
    email: '',
    department: '',
    department_code: '',
    position: '一般',
    employment_type: '正社員',
    invited_by: '管理者',
    is_admin: false,
    employee_number: '',
  })

  useEffect(() => { fetchInvitations() }, [])

  const fetchInvitations = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('employee_invitations')
        .select('*')
        .order('invited_at', { ascending: false })
      if (error) throw error
      setInvitations(data || [])
    } catch (error) {
      console.error('招待データの取得エラー:', error)
      alert('招待データの取得に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const generateToken = () =>
    Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)

  const handleSubmitInvitation = async () => {
    if (!formData.last_name || !formData.first_name) {
      alert('姓と名を入力してください')
      return
    }
    if (!formData.email) {
      alert('メールアドレスを入力してください')
      return
    }

    try {
      const token = generateToken()
      const expiresAt = new Date()
      expiresAt.setDate(expiresAt.getDate() + 7)

      const { error: dbError } = await supabase
        .from('employee_invitations')
        .insert([{
          last_name: formData.last_name,
          first_name: formData.first_name,
          email: formData.email,
          department: formData.department || '未設定',
          department_code: formData.department_code || '',
          position: formData.position,
          employment_type: formData.employment_type,
          location: '',
          invited_by: formData.invited_by,
          is_admin: formData.is_admin,
          employee_number: formData.employee_number || '',
          token,
          expires_at: expiresAt.toISOString(),
          status: 'pending',
        }])

      if (dbError) throw dbError

      const invitationUrl = `${window.location.origin}/invite/${token}`
      const emailResponse = await fetch('/api/send-invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: formData.email,
          name: `${formData.last_name} ${formData.first_name}`,
          department: formData.department || '未設定',
          position: formData.position,
          employment_type: formData.employment_type,
          location: '',
          invited_by: formData.invited_by,
          invitationUrl,
        }),
      })

      if (!emailResponse.ok) throw new Error('メール送信に失敗しました')

      alert('招待メールを送信しました')
      setShowAddModal(false)
      setFormData({
        last_name: '',
        first_name: '',
        email: '',
        department: '',
        department_code: '',
        position: '一般',
        employment_type: '正社員',
        invited_by: '管理者',
        is_admin: false,
        employee_number: '',
      })
      fetchInvitations()
    } catch (error) {
      console.error('招待送信エラー:', error)
      alert('招待の送信に失敗しました')
    }
  }

  const copyInvitationLink = (token: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/invite/${token}`)
    alert('招待リンクをコピーしました')
  }

  const deleteInvitation = async (id: number) => {
    if (!confirm('この招待を削除しますか？')) return
    try {
      const { error } = await supabase.from('employee_invitations').delete().eq('id', id)
      if (error) throw error
      alert('招待を削除しました')
      fetchInvitations()
    } catch (error) {
      console.error('削除エラー:', error)
      alert('招待の削除に失敗しました')
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem' }}>
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>従業員招待管理</h1>
          <div style={{ display: 'flex', gap: '1rem' }}>
<button onClick={() => router.push('/dashboard/invitations/new')} style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 15px rgba(16,185,129,0.4)' }}>
  ✉️ 新規招待
</button>
            <Link href="/dashboard" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>← 戻る</Link>
          </div>
        </div>

        {/* フィルターバー */}
        <div style={{ background: 'white', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', padding: '1.5rem 2rem', marginBottom: '1.5rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="🔍 氏名・メール・部署で検索"
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            style={{ flex: 1, minWidth: '220px', padding: '0.9rem 1.2rem', border: '1.5px solid #e5e7eb', borderRadius: '0.8rem', fontSize: '1.4rem', outline: 'none' }}
          />
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ padding: '0.9rem 1.2rem', border: '1.5px solid #e5e7eb', borderRadius: '0.8rem', fontSize: '1.4rem', outline: 'none', background: 'white' }}>
            <option value="all">すべてのステータス</option>
            <option value="pending">保留中</option>
            <option value="accepted">承認済み</option>
            <option value="expired">期限切れ</option>
          </select>
          <select value={filterRole} onChange={e => setFilterRole(e.target.value)} style={{ padding: '0.9rem 1.2rem', border: '1.5px solid #e5e7eb', borderRadius: '0.8rem', fontSize: '1.4rem', outline: 'none', background: 'white' }}>
            <option value="all">すべての権限</option>
            <option value="admin">管理者</option>
            <option value="general">一般</option>
          </select>
          {(searchText || filterStatus !== 'all' || filterRole !== 'all') && (
            <button onClick={() => { setSearchText(''); setFilterStatus('all'); setFilterRole('all') }} style={{ padding: '0.9rem 1.5rem', background: '#f3f4f6', color: '#6b7280', border: '1.5px solid #e5e7eb', borderRadius: '0.8rem', fontSize: '1.4rem', cursor: 'pointer', fontWeight: 600 }}>
              ✕ クリア
            </button>
          )}
        </div>

        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'auto' }}>
          {(() => {
            const filtered = invitations.filter(inv => {
              const name = `${inv.last_name || ''} ${inv.first_name || ''}`.trim()
              const matchText = !searchText || name.includes(searchText) || inv.email.includes(searchText) || (inv.department || '').includes(searchText)
              const matchStatus = filterStatus === 'all' || inv.status === filterStatus
              const matchRole = filterRole === 'all' || (filterRole === 'admin' ? inv.is_admin : !inv.is_admin)
              return matchText && matchStatus && matchRole
            }).sort((a, b) => {
              let va: string | number = ''
              let vb: string | number = ''
              if (sortKey === 'name') { va = `${a.last_name || ''}${a.first_name || ''}`; vb = `${b.last_name || ''}${b.first_name || ''}` }
              else if (sortKey === 'status') { va = a.status; vb = b.status }
              else if (sortKey === 'is_admin') { va = a.is_admin ? 1 : 0; vb = b.is_admin ? 1 : 0 }
              else if (sortKey === 'invited_at') { va = a.invited_at; vb = b.invited_at }
              else if (sortKey === 'expires_at') { va = a.expires_at; vb = b.expires_at }
              else if (sortKey === 'department') { va = a.department || ''; vb = b.department || '' }
              else if (sortKey === 'position') { va = a.position || ''; vb = b.position || '' }
              else if (sortKey === 'email') { va = a.email; vb = b.email }
              else if (sortKey === 'employee_number') { va = a.employee_number || ''; vb = b.employee_number || '' }
              const cmp = va < vb ? -1 : va > vb ? 1 : 0
              return sortOrder === 'asc' ? cmp : -cmp
            })
            return (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1100px' }}>
            <thead>
              <tr style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
                {[
                  { key: 'employee_number', label: '社員番号' },
                  { key: 'name', label: '氏名' },
                  { key: 'email', label: 'メールアドレス' },
                  { key: 'department', label: '部署' },
                  { key: 'position', label: '役職' },
                  { key: 'is_admin', label: '権限' },
                  { key: 'status', label: 'ステータス' },
                  { key: 'invited_at', label: '招待日時' },
                  { key: 'expires_at', label: '有効期限' },
                ].map(col => (
                  <th key={col.key} onClick={() => handleSort(col.key)} style={{ ...thStyle, cursor: 'pointer', userSelect: 'none', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {col.label}
                      <span style={{ fontSize: '1.1rem', opacity: sortKey === col.key ? 1 : 0.35 }}>
                        {sortKey === col.key && sortOrder === 'desc' ? '▼' : '▲'}
                      </span>
                    </div>
                  </th>
                ))}
                <th style={{ ...thStyle, textAlign: 'center', minWidth: '180px' }}>招待操作メニュー</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv, i) => (
                <tr key={inv.id} style={{ background: i % 2 === 0 ? '#f9fafb' : 'white' }}>
                  <td style={{ ...tdStyle, fontFamily: 'monospace', fontWeight: 600 }}>{inv.employee_number || <span style={{ color: '#d1d5db' }}>未設定</span>}</td>
                  <td style={tdStyle}>{inv.last_name && inv.first_name ? `${inv.last_name} ${inv.first_name}` : '未設定'}</td>
                  <td style={tdStyle}>{inv.email}</td>
                  <td style={tdStyle}>{inv.department}</td>
                  <td style={tdStyle}>{inv.position}</td>
                  <td style={tdStyle}>
                    <span style={{ padding: '0.4rem 1rem', background: inv.is_admin ? '#ede9fe' : '#f3f4f6', color: inv.is_admin ? '#6d28d9' : '#374151', borderRadius: '0.6rem', fontSize: '1.2rem', fontWeight: 'bold' }}>
                      {inv.is_admin ? '🔑 管理者' : '👤 一般'}
                    </span>
                  </td>
                  <td style={tdStyle}>
                    <span style={{ padding: '0.5rem 1.2rem', background: inv.status === 'accepted' ? '#d1fae5' : inv.status === 'expired' ? '#fee2e2' : '#fef3c7', color: inv.status === 'accepted' ? '#065f46' : inv.status === 'expired' ? '#991b1b' : '#92400e', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 'bold' }}>
                      {inv.status === 'pending' ? '保留中' : inv.status === 'accepted' ? '承認済み' : '期限切れ'}
                    </span>
                  </td>
                  <td style={tdStyle}>{new Date(inv.invited_at).toLocaleString('ja-JP')}</td>
                  <td style={tdStyle}>{new Date(inv.expires_at).toLocaleString('ja-JP')}</td>
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center' }}>
                      <button onClick={() => copyInvitationLink(inv.token)} style={{ padding: '0.6rem 1.2rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 'bold' }}>📋 コピー</button>
                      <button onClick={() => deleteInvitation(inv.id)} style={{ padding: '0.6rem 1.2rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 'bold' }}>削除</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={9} style={{ padding: '4rem', textAlign: 'center', color: '#999', fontSize: '1.6rem' }}>該当する招待が見つかりませんでした</td></tr>
              )}
            </tbody>
          </table>
            )
          })()}
        </div>

        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '1.6rem', color: '#666', fontWeight: 600 }}>
          {invitations.filter(inv => {
            const name = `${inv.last_name || ''} ${inv.first_name || ''}`.trim()
            const matchText = !searchText || name.includes(searchText) || inv.email.includes(searchText) || (inv.department || '').includes(searchText)
            const matchStatus = filterStatus === 'all' || inv.status === filterStatus
            const matchRole = filterRole === 'all' || (filterRole === 'admin' ? inv.is_admin : !inv.is_admin)
            return matchText && matchStatus && matchRole
          }).length} / {invitations.length}件の招待が見つかりました
        </div>
      </div>

      {showAddModal && (
        <Modal title="従業員を招待" onClose={() => setShowAddModal(false)}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

            {/* 姓・名を横並び */}
            <div style={{ display: 'flex', gap: '1rem' }}>
              <div style={{ flex: 1 }}>
                <FormField label="姓" required>
                  <input
                    type="text"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    style={inputStyle}
                    placeholder="山田"
                  />
                </FormField>
              </div>
              <div style={{ flex: 1 }}>
                <FormField label="名" required>
                  <input
                    type="text"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    style={inputStyle}
                    placeholder="太郎"
                  />
                </FormField>
              </div>
            </div>

            <FormField label="社員番号">
              <input type="text" value={formData.employee_number} onChange={(e) => setFormData({ ...formData, employee_number: e.target.value })} style={inputStyle} placeholder="例：EMP-0001" />
            </FormField>

            <FormField label="メールアドレス" required>
              <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} style={inputStyle} placeholder="example@company.com" />
            </FormField>

            <FormField label="部署">
              <DepartmentHierarchicalSelector
                value={formData.department_code || ''}
                onChange={(code, fullName) => setFormData({ ...formData, department_code: code, department: fullName })}
              />
            </FormField>

            <FormField label="役職" required>
              <select value={formData.position} onChange={(e) => setFormData({ ...formData, position: e.target.value })} style={inputStyle}>
                <option value="部長">部長</option>
                <option value="課長">課長</option>
                <option value="主任">主任</option>
                <option value="一般">一般</option>
              </select>
            </FormField>

            <FormField label="雇用形態" required>
              <select value={formData.employment_type} onChange={(e) => setFormData({ ...formData, employment_type: e.target.value })} style={inputStyle}>
                <option value="正社員">正社員</option>
                <option value="契約社員">契約社員</option>
                <option value="パート">パート</option>
                <option value="アルバイト">アルバイト</option>
              </select>
            </FormField>

            <div style={{ background: '#fef3c7', border: '2px solid #f59e0b', padding: '1.5rem', borderRadius: '1rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer' }}>
                <input type="checkbox" checked={formData.is_admin} onChange={(e) => setFormData({ ...formData, is_admin: e.target.checked })} style={{ width: '20px', height: '20px', cursor: 'pointer' }} />
                <div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#92400e' }}>🔑 管理者権限を付与</div>
                  <div style={{ fontSize: '1.3rem', color: '#78350f', marginTop: '0.3rem' }}>管理者として招待します（従業員管理・招待管理が可能）</div>
                </div>
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
            <button onClick={handleSubmitInvitation} style={{ flex: 1, padding: '1.2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>招待を送信</button>
            <button onClick={() => setShowAddModal(false)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', maxWidth: '600px', width: '90%', maxHeight: '90vh', overflow: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <h2 style={{ fontSize: '2.4rem', fontWeight: 'bold' }}>{title}</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '2.4rem', cursor: 'pointer', color: '#666' }}>×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function FormField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#333', marginBottom: '0.5rem' }}>
        {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
      </label>
      {children}
    </div>
  )
}

const thStyle: React.CSSProperties = { padding: '1.5rem', fontSize: '1.5rem', fontWeight: 'bold', textAlign: 'left' }
const tdStyle: React.CSSProperties = { padding: '1.5rem', fontSize: '1.4rem', borderBottom: '1px solid #e5e7eb' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none' }