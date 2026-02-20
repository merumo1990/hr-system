'use client'

import { useState } from 'react'
import Link from 'next/link'

const sampleMyNumbers = [
  { id: 1, employeeId: 1, name: '山田太郎', department: '営業部', hasMyNumber: true, registeredDate: '2020-04-15', lastAccessed: '2024-02-10', accessCount: 3 },
  { id: 2, employeeId: 2, name: '佐藤花子', department: '人事部', hasMyNumber: true, registeredDate: '2021-06-20', lastAccessed: '2024-02-12', accessCount: 5 },
  { id: 3, employeeId: 3, name: '鈴木一郎', department: '開発部', hasMyNumber: true, registeredDate: '2019-03-25', lastAccessed: '2024-01-28', accessCount: 2 },
  { id: 4, employeeId: 4, name: '田中美咲', department: '経理部', hasMyNumber: false, registeredDate: null, lastAccessed: null, accessCount: 0 },
  { id: 5, employeeId: 5, name: '高橋健太', department: '営業部', hasMyNumber: true, registeredDate: '2022-08-05', lastAccessed: '2024-02-15', accessCount: 1 },
  { id: 6, employeeId: 6, name: '伊藤雅子', department: '人事部', hasMyNumber: false, registeredDate: null, lastAccessed: null, accessCount: 0 },
]

const sampleAccessLogs = [
  { id: 1, employeeName: '山田太郎', accessedBy: '管理者: 山田太郎', action: '閲覧', timestamp: '2024-02-15 14:30:25', ipAddress: '192.168.1.100' },
  { id: 2, employeeName: '佐藤花子', accessedBy: '管理者: 山田太郎', action: '更新', timestamp: '2024-02-14 10:15:42', ipAddress: '192.168.1.100' },
  { id: 3, employeeName: '鈴木一郎', accessedBy: '管理者: 人事部長', action: '閲覧', timestamp: '2024-02-13 16:20:10', ipAddress: '192.168.1.105' },
  { id: 4, employeeName: '高橋健太', accessedBy: '管理者: 山田太郎', action: '登録', timestamp: '2024-02-12 09:45:33', ipAddress: '192.168.1.100' },
]

export default function MyNumberPage() {
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('すべて')
  const [showAccessLogs, setShowAccessLogs] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<any>(null)
  const [showMyNumber, setShowMyNumber] = useState(false)
  const [authPassword, setAuthPassword] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const filteredEmployees = sampleMyNumbers.filter(emp => {
    const matchesSearch = emp.name.includes(searchTerm) || emp.department.includes(searchTerm)
    const matchesStatus = filterStatus === 'すべて' || 
                         (filterStatus === '登録済み' && emp.hasMyNumber) ||
                         (filterStatus === '未登録' && !emp.hasMyNumber)
    return matchesSearch && matchesStatus
  })

  const handleViewMyNumber = (employee: any) => {
    setSelectedEmployee(employee)
    setShowMyNumber(true)
    setIsAuthenticated(false)
    setAuthPassword('')
  }

  const handleAuthenticate = () => {
    if (authPassword === 'admin') {
      setIsAuthenticated(true)
      alert('認証成功')
    } else {
      alert('パスワードが間違っています')
    }
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />

      <div style={{ flex: 1, padding: '3rem' }}>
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
          <div>
            <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>🔒 マイナンバー管理</h1>
            <p style={{ fontSize: '1.4rem', color: '#ef4444', marginTop: '0.5rem', fontWeight: 600 }}>
              ⚠️ 特定個人情報 - 取扱注意
            </p>
          </div>
          <Link href="/dashboard" style={{
            padding: '1rem 2rem',
            background: '#e5e7eb',
            color: '#333',
            borderRadius: '1rem',
            textDecoration: 'none',
            fontSize: '1.4rem',
            fontWeight: 'bold',
          }}>← 戻る</Link>
        </div>

        <div style={{
          background: '#fef2f2',
          border: '2px solid #ef4444',
          padding: '2rem',
          borderRadius: '1.5rem',
          marginBottom: '3rem',
        }}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'start' }}>
            <span style={{ fontSize: '2.5rem' }}>⚠️</span>
            <div>
              <h3 style={{ fontSize: '1.8rem', fontWeight: 'bold', color: '#991b1b', marginBottom: '1rem' }}>
                セキュリティ上の注意事項
              </h3>
              <ul style={{ fontSize: '1.4rem', color: '#7f1d1d', lineHeight: '2', paddingLeft: '2rem' }}>
                <li>マイナンバーは特定個人情報として厳格に管理されています</li>
                <li>閲覧・更新はすべてアクセスログに記録されます</li>
                <li>不正アクセスは法的責任を問われる可能性があります</li>
                <li>必要最小限の範囲でのみ取り扱ってください</li>
              </ul>
            </div>
          </div>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '2rem',
          marginBottom: '3rem',
        }}>
          <StatCard icon="👥" title="総従業員数" value={sampleMyNumbers.length} color="#667eea" />
          <StatCard icon="✅" title="登録済み" value={sampleMyNumbers.filter(e => e.hasMyNumber).length} color="#10b981" />
          <StatCard icon="❌" title="未登録" value={sampleMyNumbers.filter(e => !e.hasMyNumber).length} color="#ef4444" />
          <StatCard icon="📊" title="登録率" value={`${Math.round((sampleMyNumbers.filter(e => e.hasMyNumber).length / sampleMyNumbers.length) * 100)}%`} color="#f59e0b" />
        </div>

        <div style={{
          background: 'white',
          padding: '2.5rem',
          borderRadius: '2rem',
          marginBottom: '2rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '2fr 1fr auto',
            gap: '1.5rem',
            alignItems: 'end',
          }}>
            <div>
              <label style={{
                display: 'block',
                fontSize: '1.4rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.8rem',
              }}>検索</label>
              <input
                type="text"
                placeholder="従業員名または部署で検索"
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

            <div>
              <label style={{
                display: 'block',
                fontSize: '1.4rem',
                fontWeight: 600,
                color: '#666',
                marginBottom: '0.8rem',
              }}>ステータス</label>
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
                <option>すべて</option>
                <option>登録済み</option>
                <option>未登録</option>
              </select>
            </div>

            <button
              onClick={() => setShowAccessLogs(true)}
              style={{
                padding: '1.2rem 2.5rem',
                background: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '1rem',
                fontSize: '1.6rem',
                fontWeight: 'bold',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              📋 アクセスログ
            </button>
          </div>
        </div>

        <div style={{
          background: 'white',
          borderRadius: '2rem',
          boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
          overflow: 'auto',
        }}>
          <table style={{
            width: '100%',
            borderCollapse: 'collapse',
            minWidth: '1000px',
          }}>
            <thead>
              <tr style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
              }}>
                <th style={tableHeaderStyle}>ID</th>
                <th style={tableHeaderStyle}>氏名</th>
                <th style={tableHeaderStyle}>部署</th>
                <th style={tableHeaderStyle}>マイナンバー</th>
                <th style={tableHeaderStyle}>登録日</th>
                <th style={tableHeaderStyle}>最終アクセス</th>
                <th style={tableHeaderStyle}>アクセス回数</th>
                <th style={tableHeaderStyle}>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((employee, index) => (
                <tr
                  key={employee.id}
                  style={{
                    background: index % 2 === 0 ? '#f9fafb' : 'white',
                  }}
                >
                  <td style={tableCellStyle}>{employee.employeeId}</td>
                  <td style={{...tableCellStyle, fontWeight: 'bold', color: '#667eea'}}>{employee.name}</td>
                  <td style={tableCellStyle}>{employee.department}</td>
                  <td style={tableCellStyle}>
                    {employee.hasMyNumber ? (
                      <span style={{
                        padding: '0.5rem 1rem',
                        background: '#f3f4f6',
                        color: '#666',
                        borderRadius: '0.5rem',
                        fontSize: '1.3rem',
                        fontFamily: 'monospace',
                      }}>
                        ●●●●-●●●●-●●●●
                      </span>
                    ) : (
                      <span style={{ color: '#ef4444', fontWeight: 'bold' }}>未登録</span>
                    )}
                  </td>
                  <td style={tableCellStyle}>{employee.registeredDate || '-'}</td>
                  <td style={tableCellStyle}>{employee.lastAccessed || '-'}</td>
                  <td style={tableCellStyle}>{employee.accessCount}</td>
                  <td style={tableCellStyle}>
                    <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'center' }}>
                      {employee.hasMyNumber ? (
                        <button 
                          onClick={() => handleViewMyNumber(employee)}
                          style={{
                            padding: '0.8rem 1.5rem',
                            background: '#3b82f6',
                            color: 'white',
                            border: 'none',
                            borderRadius: '0.8rem',
                            fontSize: '1.3rem',
                            cursor: 'pointer',
                            fontWeight: 'bold',
                          }}
                        >
                          👁️ 表示
                        </button>
                      ) : (
                        <button style={{
                          padding: '0.8rem 1.5rem',
                          background: '#667eea',
                          color: 'white',
                          border: 'none',
                          borderRadius: '0.8rem',
                          fontSize: '1.3rem',
                          cursor: 'pointer',
                          fontWeight: 'bold',
                        }}>
                          ➕ 登録
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showMyNumber && selectedEmployee && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}
        onClick={() => setShowMyNumber(false)}>
          <div style={{
            background: 'white',
            padding: '3rem',
            borderRadius: '2rem',
            maxWidth: '600px',
            width: '90%',
            border: '3px solid #ef4444',
          }}
          onClick={(e) => e.stopPropagation()}>
            <h2 style={{
              fontSize: '2.5rem',
              fontWeight: 900,
              marginBottom: '2rem',
              color: '#333',
            }}>
              🔒 マイナンバー表示
            </h2>

            <div style={{
              background: '#fef2f2',
              padding: '1.5rem',
              borderRadius: '1rem',
              marginBottom: '2rem',
              border: '2px solid #fca5a5',
            }}>
              <p style={{ fontSize: '1.4rem', color: '#991b1b', fontWeight: 600 }}>
                ⚠️ この操作はアクセスログに記録されます
              </p>
            </div>

            <div style={{ marginBottom: '2rem' }}>
              <p style={{ fontSize: '1.6rem', color: '#666', marginBottom: '0.5rem' }}>
                <strong>対象者:</strong> {selectedEmployee.name}
              </p>
              <p style={{ fontSize: '1.6rem', color: '#666' }}>
                <strong>部署:</strong> {selectedEmployee.department}
              </p>
            </div>

            {!isAuthenticated ? (
              <div>
                <label style={{
                  display: 'block',
                  fontSize: '1.6rem',
                  fontWeight: 600,
                  color: '#333',
                  marginBottom: '1rem',
                }}>
                  管理者パスワードを入力してください
                </label>
                <input
                  type="password"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="パスワード（デモ: admin）"
                  style={{
                    width: '100%',
                    padding: '1.2rem 1.5rem',
                    fontSize: '1.6rem',
                    border: '2px solid #e5e7eb',
                    borderRadius: '1rem',
                    outline: 'none',
                    marginBottom: '1.5rem',
                  }}
                />
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <button
                    onClick={handleAuthenticate}
                    style={{
                      flex: 1,
                      padding: '1.2rem',
                      background: '#667eea',
                      color: 'white',
                      border: 'none',
                      borderRadius: '1rem',
                      fontSize: '1.6rem',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                    }}
                  >
                    認証
                  </button>
                  <button
                    onClick={() => setShowMyNumber(false)}
                    style={{
                      flex: 1,
                      padding: '1.2rem',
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
            ) : (
              <div>
                <div style={{
                  background: '#f0fdf4',
                  padding: '2rem',
                  borderRadius: '1rem',
                  marginBottom: '2rem',
                  border: '2px solid #86efac',
                }}>
                  <p style={{ fontSize: '1.4rem', color: '#166534', marginBottom: '1rem', fontWeight: 600 }}>
                    マイナンバー:
                  </p>
                  <p style={{
                    fontSize: '2.5rem',
                    color: '#059669',
                    fontWeight: 'bold',
                    fontFamily: 'monospace',
                    letterSpacing: '0.2rem',
                  }}>
                    1234-5678-9012
                  </p>
                </div>
                <button
                  onClick={() => setShowMyNumber(false)}
                  style={{
                    width: '100%',
                    padding: '1.2rem',
                    background: '#667eea',
                    color: 'white',
                    border: 'none',
                    borderRadius: '1rem',
                    fontSize: '1.6rem',
                    fontWeight: 'bold',
                    cursor: 'pointer',
                  }}
                >
                  閉じる
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showAccessLogs && (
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
        onClick={() => setShowAccessLogs(false)}>
          <div style={{
            background: 'white',
            padding: '3rem',
            borderRadius: '2rem',
            maxWidth: '900px',
            width: '90%',
            maxHeight: '80vh',
            overflow: 'auto',
          }}
          onClick={(e) => e.stopPropagation()}>
            <h2 style={{
              fontSize: '2.5rem',
              fontWeight: 900,
              marginBottom: '2rem',
              color: '#333',
            }}>
              📋 アクセスログ
            </h2>

            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}>
              {sampleAccessLogs.map(log => (
                <div
                  key={log.id}
                  style={{
                    padding: '1.5rem',
                    background: '#f9fafb',
                    borderRadius: '1rem',
                    border: '1px solid #e5e7eb',
                  }}
                >
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '0.8rem',
                  }}>
                    <span style={{
                      fontSize: '1.6rem',
                      fontWeight: 'bold',
                      color: '#333',
                    }}>
                      {log.employeeName}
                    </span>
                    <span style={{
                      padding: '0.4rem 1rem',
                      background: log.action === '登録' ? '#dbeafe' : log.action === '更新' ? '#fef3c7' : '#f3f4f6',
                      color: log.action === '登録' ? '#1e40af' : log.action === '更新' ? '#92400e' : '#374151',
                      borderRadius: '0.6rem',
                      fontSize: '1.2rem',
                      fontWeight: 'bold',
                    }}>
                      {log.action}
                    </span>
                  </div>
                  <div style={{ fontSize: '1.4rem', color: '#666' }}>
                    <p>👤 操作者: {log.accessedBy}</p>
                    <p>🕐 日時: {log.timestamp}</p>
                    <p>🌐 IPアドレス: {log.ipAddress}</p>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowAccessLogs(false)}
              style={{
                width: '100%',
                marginTop: '2rem',
                padding: '1rem 2rem',
                background: '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '1rem',
                fontSize: '1.6rem',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              閉じる
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ icon, title, value, color }: { icon: string; title: string; value: number | string; color: string }) {
  return (
    <div style={{
      background: 'white',
      padding: '2rem',
      borderRadius: '1.5rem',
      boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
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
        <h2 style={{ fontSize: '2rem', fontWeight: 900, textAlign: 'center' }}>HR System</h2>
      </div>
      <nav>
        <MenuItem href="/dashboard" icon="🏠" label="ダッシュボード" />
        <MenuItem href="/dashboard/employees" icon="👥" label="従業員管理" />
        <MenuItem href="/dashboard/documents" icon="📄" label="書類管理" />
        <MenuItem href="/dashboard/workflow" icon="✅" label="ワークフロー" />
        <MenuItem href="/dashboard/mynumber" icon="🔒" label="マイナンバー" active />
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
      }}
    >
      <span style={{ fontSize: '2rem' }}>{icon}</span>
      <span>{label}</span>
    </Link>
  )
}

const tableHeaderStyle: React.CSSProperties = {
  padding: '1.5rem',
  fontSize: '1.5rem',
  fontWeight: 'bold',
  textAlign: 'left',
}

const tableCellStyle: React.CSSProperties = {
  padding: '1.5rem',
  fontSize: '1.4rem',
  borderBottom: '1px solid #e5e7eb',
}