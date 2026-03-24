'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'

interface ChangeLog {
  id: string
  employee_id: number
  field_name: string
  field_label?: string
  before_value?: string
  after_value?: string
  changed_by_name?: string
  changed_at: string
}

interface DeptCount {
  department: string
  count: number
}

export default function DashboardPage() {
  const router = useRouter()
  const [userName, setUserName] = useState('')
  const [stats, setStats] = useState({ active: 0, leave: 0, newThisMonth: 0, invited: 0 })
  const [deptCounts, setDeptCounts] = useState<DeptCount[]>([])
  const [changeLogs, setChangeLogs] = useState<ChangeLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: emp } = await supabase.from('employees').select('last_name, first_name, name').eq('email', user.email).maybeSingle()
        if (emp) {
          setUserName(emp.last_name && emp.first_name ? `${emp.last_name} ${emp.first_name}` : emp.name || user.email || '')
        } else {
          setUserName(user.email || '')
        }
      }

      const now = new Date()
      const firstOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`

      const ACTIVE_STATUSES = ['在籍', 'active', '在職']
      const [activeRes, leaveRes, newRes, invRes, allEmpsRes, logsRes] = await Promise.all([
        supabase.from('employees').select('id').in('status', ACTIVE_STATUSES),
        supabase.from('employees').select('id').eq('status', '休職'),
        supabase.from('employees').select('id').in('status', ACTIVE_STATUSES).gte('join_date', firstOfMonth),
        supabase.from('employee_invitations').select('id').eq('status', 'pending'),
        supabase.from('employees').select('department, status'),
        supabase.from('employee_change_logs').select('*').order('changed_at', { ascending: false }).limit(8),
      ])

      setStats({
        active: activeRes.data?.length || 0,
        leave: leaveRes.data?.length || 0,
        newThisMonth: newRes.data?.length || 0,
        invited: invRes.data?.length || 0,
      })

      // 部署別集計（在籍系のみ）
      const deptMap: Record<string, number> = {}
      for (const e of (allEmpsRes.data || []).filter((e: any) => ACTIVE_STATUSES.includes(e.status))) {
        const dept = e.department || '未設定'
        deptMap[dept] = (deptMap[dept] || 0) + 1
      }
      const sorted = Object.entries(deptMap)
        .map(([department, count]) => ({ department, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)
      setDeptCounts(sorted)

      setChangeLogs(logsRes.data || [])
    } catch (e) {
      console.error('ダッシュボード取得エラー:', e)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const relativeTime = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime()
    const mins = Math.floor(diff / 60000)
    if (mins < 1) return 'たった今'
    if (mins < 60) return `${mins}分前`
    const hrs = Math.floor(mins / 60)
    if (hrs < 24) return `${hrs}時間前`
    const days = Math.floor(hrs / 24)
    if (days < 30) return `${days}日前`
    return `${Math.floor(days / 30)}ヶ月前`
  }

  const maxDeptCount = deptCounts.length > 0 ? Math.max(...deptCounts.map(d => d.count)) : 1

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.4rem', color: '#9ca3af', marginBottom: '0.2rem' }}>
              {loading ? '' : `こんにちは、${userName}さん`}
            </div>
            <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>ダッシュボード</h1>
          </div>
          <button onClick={handleLogout} style={{ padding: '1rem 2.5rem', background: '#667eea', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
            ログアウト
          </button>
        </div>

        {/* サマリーカード */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2rem', marginBottom: '3rem' }}>
          <Link href="/dashboard/employees?status=在職" style={{ textDecoration: 'none' }}>
            <div style={{ background: 'white', padding: '2.5rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', borderLeft: '5px solid #667eea', cursor: 'pointer', transition: 'transform 0.15s' }}>
              <div style={{ fontSize: '1.3rem', color: '#6b7280', fontWeight: 600, marginBottom: '0.8rem' }}>👥 在職従業員数</div>
              <div style={{ fontSize: '3.6rem', fontWeight: 900, color: '#667eea' }}>{loading ? '...' : stats.active}<span style={{ fontSize: '1.6rem', fontWeight: 600, color: '#6b7280' }}>名</span></div>
              <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.5rem' }}>現在の在職者</div>
            </div>
          </Link>
          <Link href="/dashboard/employees?status=休職" style={{ textDecoration: 'none' }}>
            <div style={{ background: 'white', padding: '2.5rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', borderLeft: '5px solid #f59e0b', cursor: 'pointer' }}>
              <div style={{ fontSize: '1.3rem', color: '#6b7280', fontWeight: 600, marginBottom: '0.8rem' }}>🏥 休職中</div>
              <div style={{ fontSize: '3.6rem', fontWeight: 900, color: '#f59e0b' }}>{loading ? '...' : stats.leave}<span style={{ fontSize: '1.6rem', fontWeight: 600, color: '#6b7280' }}>名</span></div>
              <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.5rem' }}>休職中の従業員</div>
            </div>
          </Link>
          <div style={{ background: 'white', padding: '2.5rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', borderLeft: '5px solid #10b981' }}>
            <div style={{ fontSize: '1.3rem', color: '#6b7280', fontWeight: 600, marginBottom: '0.8rem' }}>🎉 今月の入社</div>
            <div style={{ fontSize: '3.6rem', fontWeight: 900, color: '#10b981' }}>{loading ? '...' : stats.newThisMonth}<span style={{ fontSize: '1.6rem', fontWeight: 600, color: '#6b7280' }}>名</span></div>
            <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.5rem' }}>今月入社した社員</div>
          </div>
          <Link href="/dashboard/invitations" style={{ textDecoration: 'none' }}>
            <div style={{ background: 'white', padding: '2.5rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', borderLeft: '5px solid #8b5cf6', cursor: 'pointer' }}>
              <div style={{ fontSize: '1.3rem', color: '#6b7280', fontWeight: 600, marginBottom: '0.8rem' }}>📨 招待中</div>
              <div style={{ fontSize: '3.6rem', fontWeight: 900, color: '#8b5cf6' }}>{loading ? '...' : stats.invited}<span style={{ fontSize: '1.6rem', fontWeight: 600, color: '#6b7280' }}>件</span></div>
              <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.5rem' }}>承認待ちの招待</div>
            </div>
          </Link>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginBottom: '3rem' }}>
          {/* 部署別人数 */}
          <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 900, color: '#1f2937', marginBottom: '2.5rem' }}>🏢 部署別人数</h2>
            {loading ? (
              <div style={{ color: '#9ca3af', fontSize: '1.4rem', textAlign: 'center', padding: '2rem' }}>読み込み中...</div>
            ) : deptCounts.length === 0 ? (
              <div style={{ color: '#9ca3af', fontSize: '1.4rem', textAlign: 'center', padding: '2rem' }}>データなし</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
                {deptCounts.map(d => (
                  <div key={d.department}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '1.4rem', color: '#374151', fontWeight: 600 }}>{d.department}</span>
                      <span style={{ fontSize: '1.4rem', color: '#6b7280', fontWeight: 700 }}>{d.count}名</span>
                    </div>
                    <div style={{ background: '#f3f4f6', borderRadius: '2rem', height: '1rem', overflow: 'hidden' }}>
                      <div style={{ height: '100%', background: 'linear-gradient(90deg, #667eea, #764ba2)', borderRadius: '2rem', width: `${(d.count / maxDeptCount) * 100}%`, transition: 'width 0.6s ease' }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* クイックアクション */}
          <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 900, color: '#1f2937', marginBottom: '2.5rem' }}>⚡ クイックアクション</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {[
                { href: '/dashboard/employees/new', icon: '➕', label: '従業員を追加', desc: '新しい従業員を登録する', color: '#667eea' },
                { href: '/dashboard/invitations', icon: '📨', label: '招待を送る', desc: '入社予定者に招待メールを送付', color: '#f093fb' },
                { href: '/dashboard/workflow', icon: '📋', label: 'ワークフロー確認', desc: '申請・承認状況を確認する', color: '#4facfe' },
                { href: '/dashboard/settings', icon: '⚙️', label: '設定', desc: 'システム設定を変更する', color: '#43e97b' },
              ].map(item => (
                <Link key={item.href} href={item.href} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem 2rem', background: '#f9fafb', borderRadius: '1.2rem', border: '1px solid #e5e7eb', transition: 'background 0.15s' }}>
                  <div style={{ width: '4.5rem', height: '4.5rem', background: item.color, borderRadius: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', flexShrink: 0 }}>
                    {item.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1f2937' }}>{item.label}</div>
                    <div style={{ fontSize: '1.2rem', color: '#9ca3af' }}>{item.desc}</div>
                  </div>
                  <div style={{ marginLeft: 'auto', color: '#d1d5db', fontSize: '1.8rem' }}>›</div>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* 最近の変更履歴 */}
        <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 900, color: '#1f2937' }}>📋 最近の変更履歴</h2>
            <Link href="/dashboard/employees" style={{ fontSize: '1.4rem', color: '#6b7280', textDecoration: 'none', fontWeight: 600 }}>すべて見る →</Link>
          </div>
          {loading ? (
            <div style={{ color: '#9ca3af', fontSize: '1.4rem', textAlign: 'center', padding: '3rem' }}>読み込み中...</div>
          ) : changeLogs.length === 0 ? (
            <div style={{ color: '#9ca3af', fontSize: '1.4rem', textAlign: 'center', padding: '3rem' }}>変更履歴はありません</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              {changeLogs.map(log => (
                <Link key={log.id} href={`/dashboard/employees/${log.employee_id}/history/${encodeURIComponent(log.field_name)}`} style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem 2rem', background: '#f9fafb', borderRadius: '1.2rem', border: '1px solid #e5e7eb' }}>
                  <div style={{ width: '1rem', height: '1rem', borderRadius: '50%', background: '#dc2626', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.4rem', fontWeight: 700, color: '#374151' }}>{log.changed_by_name || '不明'}</span>
                      <span style={{ fontSize: '1.3rem', color: '#6b7280' }}>が</span>
                      <span style={{ fontSize: '1.4rem', fontWeight: 700, color: '#374151' }}>{log.field_label || log.field_name}</span>
                      <span style={{ fontSize: '1.3rem', color: '#6b7280' }}>を変更</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginTop: '0.4rem', flexWrap: 'wrap' }}>
                      <span style={{ padding: '0.2rem 0.8rem', background: '#fee2e2', color: '#991b1b', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 600 }}>{log.before_value || '（空）'}</span>
                      <span style={{ color: '#9ca3af', fontSize: '1.2rem' }}>→</span>
                      <span style={{ padding: '0.2rem 0.8rem', background: '#d1fae5', color: '#065f46', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 600 }}>{log.after_value || '（空）'}</span>
                    </div>
                  </div>
                  <span style={{ fontSize: '1.2rem', color: '#9ca3af', flexShrink: 0 }}>{relativeTime(log.changed_at)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
