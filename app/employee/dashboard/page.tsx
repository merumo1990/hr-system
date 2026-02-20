'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface Employee {
  id: number
  name: string
  employee_id: string
  email: string
  birth_date: string
  phone: string
  address: string
  department: string
  position: string
  employment_type: string
  location: string
  hire_date: string
}

export default function EmployeeDashboard() {
  const router = useRouter()
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    try {
      // 現在のユーザーを取得
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      
      if (authError || !user) {
        router.push('/login')
        return
      }

      // 従業員データを取得
      const { data: employeeData, error: employeeError } = await supabase
        .from('employees')
        .select('*')
        .eq('auth_user_id', user.id)
        .single()

      if (employeeError) throw employeeError

      setEmployee(employeeData)
      setLoading(false)
    } catch (error) {
      console.error('認証エラー:', error)
      router.push('/login')
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  if (!employee) {
    return null
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>
      {/* ヘッダー */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '2rem 3rem',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.1)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 900, margin: 0 }}>HR System - 従業員ポータル</h1>
          <button
            onClick={handleLogout}
            style={{
              padding: '1rem 2rem',
              background: 'rgba(255, 255, 255, 0.2)',
              color: 'white',
              border: '2px solid white',
              borderRadius: '0.8rem',
              fontSize: '1.4rem',
              fontWeight: 'bold',
              cursor: 'pointer',
            }}
          >
            🚪 ログアウト
          </button>
        </div>
      </div>

      <div style={{ padding: '3rem' }}>
        {/* ウェルカムメッセージ */}
        <div style={{
          background: 'white',
          padding: '2rem 3rem',
          borderRadius: '2rem',
          marginBottom: '3rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
        }}>
          <h2 style={{ fontSize: '2.4rem', fontWeight: 'bold', marginBottom: '1rem' }}>
            ようこそ、{employee.name} さん
          </h2>
          <p style={{ fontSize: '1.6rem', color: '#666' }}>
            従業員番号: {employee.employee_id}
          </p>
        </div>

        {/* 従業員情報カード */}
        <div style={{
          background: 'white',
          padding: '3rem',
          borderRadius: '2rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
          marginBottom: '3rem',
        }}>
          <h3 style={{
            fontSize: '2rem',
            fontWeight: 'bold',
            marginBottom: '2rem',
            paddingBottom: '1rem',
            borderBottom: '2px solid #e5e7eb',
          }}>
            👤 基本情報
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
            <InfoItem label="氏名" value={employee.name} />
            <InfoItem label="社員番号" value={employee.employee_id} />
            <InfoItem label="メールアドレス" value={employee.email} />
            <InfoItem label="生年月日" value={employee.birth_date} />
            <InfoItem label="電話番号" value={employee.phone} />
            <InfoItem label="住所" value={employee.address} />
            <InfoItem label="部署" value={employee.department || '未設定'} />
            <InfoItem label="役職" value={employee.position} />
            <InfoItem label="雇用形態" value={employee.employment_type} />
            <InfoItem label="勤務地" value={employee.location} />
            <InfoItem label="入社日" value={employee.hire_date || '未設定'} />
          </div>
        </div>

        {/* クイックアクション */}
        <div style={{
          background: 'white',
          padding: '3rem',
          borderRadius: '2rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
        }}>
          <h3 style={{
            fontSize: '2rem',
            fontWeight: 'bold',
            marginBottom: '2rem',
            paddingBottom: '1rem',
            borderBottom: '2px solid #e5e7eb',
          }}>
            🚀 クイックアクション
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '2rem' }}>
            <ActionCard
              icon="📄"
              title="書類管理"
              description="契約書や給与明細を確認"
              color="#3b82f6"
            />
            <ActionCard
              icon="📅"
              title="勤怠管理"
              description="出勤・退勤を記録"
              color="#10b981"
            />
            <ActionCard
              icon="💰"
              title="給与明細"
              description="給与情報を確認"
              color="#f59e0b"
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{
        fontSize: '1.3rem',
        fontWeight: 600,
        color: '#666',
        marginBottom: '0.5rem',
      }}>
        {label}
      </div>
      <div style={{
        fontSize: '1.6rem',
        color: '#333',
        fontWeight: 500,
      }}>
        {value || '未設定'}
      </div>
    </div>
  )
}

function ActionCard({ icon, title, description, color }: {
  icon: string
  title: string
  description: string
  color: string
}) {
  return (
    <div style={{
      background: `${color}10`,
      border: `2px solid ${color}30`,
      padding: '2rem',
      borderRadius: '1.5rem',
      cursor: 'pointer',
      transition: 'all 0.3s',
    }}>
      <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>{icon}</div>
      <h4 style={{
        fontSize: '1.8rem',
        fontWeight: 'bold',
        marginBottom: '0.5rem',
        color: color,
      }}>
        {title}
      </h4>
      <p style={{ fontSize: '1.4rem', color: '#666' }}>
        {description}
      </p>
    </div>
  )
}