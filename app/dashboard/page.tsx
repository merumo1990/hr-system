'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function DashboardPage() {
  const router = useRouter()
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [userName, setUserName] = useState('')
  const [stats, setStats] = useState({ employees: 0, pendingDocs: 0, pendingWorkflow: 0, notifications: 0 })
  const [activities, setActivities] = useState<{ icon: string; text: string; time: string }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      // ログインユーザー取得
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: emp } = await supabase.from('employees').select('last_name, first_name, name').eq('email', user.email).single()
        if (emp) {
          setUserName(emp.last_name && emp.first_name ? `${emp.last_name} ${emp.first_name}` : emp.name || user.email || '')
        } else {
          setUserName(user.email || '')
        }
      }

      // 従業員数
      const { count: empCount } = await supabase.from('employees').select('*', { count: 'exact', head: true }).eq('status', '在職')

      // 招待中（承認待ち）
      const { count: invCount } = await supabase.from('employee_invitations').select('*', { count: 'exact', head: true }).eq('status', 'pending')

      // ワークフロー承認待ち
      const wfResult = await supabase.from('workflow_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending')
      const wfCount = wfResult.count || 0

      setStats({
        employees: empCount || 0,
        pendingDocs: invCount || 0,
        pendingWorkflow: wfCount || 0,
        notifications: (invCount || 0) + (wfCount || 0),
      })

      // 最近の従業員（アクティビティ）
      const { data: recentEmps } = await supabase.from('employees').select('name, last_name, first_name, join_date, status').order('id', { ascending: false }).limit(3)

      const acts = (recentEmps || []).map(e => {
        const name = e.last_name && e.first_name ? `${e.last_name} ${e.first_name}` : e.name
        const joinDate = e.join_date ? new Date(e.join_date) : null
        const now = new Date()
        const diffDays = joinDate ? Math.floor((now.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24)) : null
        const timeStr = diffDays === null ? '' : diffDays === 0 ? '今日' : diffDays < 7 ? `${diffDays}日前` : `${Math.floor(diffDays / 7)}週間前`
        return { icon: '👤', text: `${name}さんが登録されています`, time: timeStr }
      })

      // 招待中のアクティビティ
      const { data: recentInvs } = await supabase.from('employee_invitations').select('last_name, first_name, email, created_at').order('created_at', { ascending: false }).limit(2)
      const invActs = (recentInvs || []).map(inv => {
        const name = inv.last_name && inv.first_name ? `${inv.last_name} ${inv.first_name}` : inv.email
        const created = new Date(inv.created_at)
        const diffDays = Math.floor((new Date().getTime() - created.getTime()) / (1000 * 60 * 60 * 24))
        const timeStr = diffDays === 0 ? '今日' : `${diffDays}日前`
        return { icon: '✉️', text: `${name}さんに招待メールを送信しました`, time: timeStr }
      })

      setActivities([...acts, ...invActs].slice(0, 5))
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

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <div style={{ width: isSidebarOpen ? '320px' : '80px', background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)', color: 'white', transition: 'width 0.3s ease', padding: '2rem 1rem', position: 'relative', flexShrink: 0 }}>
        <div style={{ marginBottom: '3rem', paddingBottom: '2rem', borderBottom: '2px solid rgba(255,255,255,0.2)' }}>
          <h2 style={{ fontSize: isSidebarOpen ? '2rem' : '1.5rem', fontWeight: 900, textAlign: 'center', transition: 'all 0.3s ease' }}>
            {isSidebarOpen ? 'HR System' : 'HR'}
          </h2>
        </div>
        <nav>
          <MenuItem href="/dashboard" icon="🏠" label="ダッシュボード" isOpen={isSidebarOpen} />
          <MenuItem href="/dashboard/employees" icon="👥" label="従業員管理" isOpen={isSidebarOpen} />
          <MenuItem href="/dashboard/invitations" icon="✉️" label="招待管理" isOpen={isSidebarOpen} />
          <MenuItem href="/dashboard/documents" icon="📄" label="書類管理" isOpen={isSidebarOpen} />
          <MenuItem href="/dashboard/workflow" icon="✅" label="ワークフロー" isOpen={isSidebarOpen} />
          <MenuItem href="/dashboard/mynumber" icon="🔒" label="マイナンバー" isOpen={isSidebarOpen} />
          <MenuItem href="/dashboard/settings" icon="⚙️" label="設定" isOpen={isSidebarOpen} />
        </nav>
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} style={{ position: 'absolute', bottom: '2rem', left: '50%', transform: 'translateX(-50%)', background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', padding: '0.8rem 1.5rem', borderRadius: '1rem', cursor: 'pointer', fontSize: '1.5rem', fontWeight: 'bold' }}>
          {isSidebarOpen ? '◀' : '▶'}
        </button>
      </div>

      <div style={{ flex: 1, padding: '3rem' }}>
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>ダッシュボード</h1>
          <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
            <div style={{ fontSize: '1.6rem', color: '#666', fontWeight: 600 }}>
              {loading ? '読み込み中...' : `管理者: ${userName}`}
            </div>
            <button onClick={handleLogout} style={{ padding: '1rem 2rem', background: '#667eea', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
              ログアウト
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem', marginBottom: '3rem' }}>
          <StatsCard icon="👥" title="在職従業員数" value={loading ? '...' : `${stats.employees}名`} color="#667eea" subtext="現在の在職者数" />
          <StatsCard icon="✉️" title="招待中" value={loading ? '...' : `${stats.pendingDocs}件`} color="#f093fb" subtext="承認待ちの招待" />
          <StatsCard icon="✅" title="承認待ち" value={loading ? '...' : `${stats.pendingWorkflow}件`} color="#4facfe" subtext="ワークフロー" />
          <StatsCard icon="🔔" title="通知" value={loading ? '...' : `${stats.notifications}件`} color="#43e97b" subtext="要対応" />
        </div>

        <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 900, color: '#333', marginBottom: '2rem' }}>最近のアクティビティ</h2>
          {loading ? (
            <div style={{ fontSize: '1.6rem', color: '#999', textAlign: 'center', padding: '3rem' }}>読み込み中...</div>
          ) : activities.length === 0 ? (
            <div style={{ fontSize: '1.6rem', color: '#999', textAlign: 'center', padding: '3rem' }}>アクティビティはありません</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {activities.map((a, i) => <ActivityItem key={i} icon={a.icon} text={a.text} time={a.time} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function MenuItem({ href, icon, label, isOpen }: { href: string; icon: string; label: string; isOpen: boolean }) {
  return (
    <Link href={href} style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem', marginBottom: '1rem', borderRadius: '1.5rem', textDecoration: 'none', color: 'white', fontSize: '1.6rem', fontWeight: 600, background: 'rgba(255,255,255,0.1)' }}>
      <span style={{ fontSize: '2rem' }}>{icon}</span>
      {isOpen && <span>{label}</span>}
    </Link>
  )
}

function StatsCard({ icon, title, value, color, subtext }: { icon: string; title: string; value: string; color: string; subtext: string }) {
  return (
    <div style={{ background: 'white', padding: '2.5rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{icon}</div>
      <div style={{ fontSize: '1.4rem', color: '#999', marginBottom: '0.5rem', fontWeight: 600 }}>{title}</div>
      <div style={{ fontSize: '3rem', fontWeight: 900, color, marginBottom: '0.5rem' }}>{value}</div>
      <div style={{ fontSize: '1.2rem', color: '#666' }}>{subtext}</div>
    </div>
  )
}

function ActivityItem({ icon, text, time }: { icon: string; text: string; time: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', padding: '1.5rem', background: '#f9fafb', borderRadius: '1.5rem' }}>
      <span style={{ fontSize: '2.5rem' }}>{icon}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '1.6rem', color: '#333', fontWeight: 600 }}>{text}</div>
        <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.3rem' }}>{time}</div>
      </div>
    </div>
  )
}