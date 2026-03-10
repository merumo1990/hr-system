'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { EMPLOYEE_VARIABLES } from '@/app/components/DocumentEditor'
import { supabase } from '@/lib/supabase'

// SSRを無効にしてTipTapをロード（SSR非対応のため必須）
const DocumentEditor = dynamic(() => import('@/app/components/DocumentEditor'), { ssr: false })

const INITIAL_CONTENT = '<p>ここにテンプレートの内容を入力してください。</p><p>従業員情報は右側のパネルから変数として挿入できます。</p>'

export default function NewTemplatePage() {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '',
    admin_name: '',
    requires_agreement: false,
    created_by: '',
  })
  const [content, setContent] = useState(INITIAL_CONTENT)
  const [activeCategory, setActiveCategory] = useState('基本情報')

  // エディタへ変数挿入（クリップボード経由 or テキスト挿入）
  function handleInsertVariable(variable: string) {
    // カーソル位置に挿入するためのカスタムイベントを発火
    const event = new CustomEvent('insertVariable', { detail: variable })
    document.dispatchEvent(event)
  }

  async function handleSave(status: string) {
    if (!form.name.trim()) {
      alert('テンプレート名（従業員向け）は必須です')
      return
    }
    setSaving(true)

    const today = new Date().toISOString().split('T')[0]
    const { error } = await supabase.from('document_templates').insert({
      name: form.name,
      admin_name: form.admin_name || null,
      requires_agreement: form.requires_agreement,
      content,
      status,
      created_by: form.created_by || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })

    if (error) {
      alert('保存に失敗しました: ' + error.message)
      setSaving(false)
      return
    }
    router.push('/dashboard/documents/templates')
  }

  const categories = [...new Set(EMPLOYEE_VARIABLES.map(v => v.category))]
  const filteredVars = EMPLOYEE_VARIABLES.filter(v => v.category === activeCategory)

  const inputStyle = {
    width: '100%',
    padding: '1.2rem 1.5rem',
    fontSize: '1.6rem',
    border: '2px solid #e5e7eb',
    borderRadius: '1rem',
    outline: 'none',
    boxSizing: 'border-box' as const,
  }

  const labelStyle = {
    display: 'block',
    fontSize: '1.4rem',
    fontWeight: 600,
    color: '#555',
    marginBottom: '0.8rem',
  }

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
              <Link href="/dashboard/documents/templates" style={{ color: '#667eea', textDecoration: 'none' }}>書類テンプレート一覧</Link>
              {' › '}新規作成
            </div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, color: '#333' }}>書類テンプレートの作成</h1>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={() => router.push('/dashboard/documents/templates')}
              style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}
            >
              ← 戻る
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '2rem', alignItems: 'start' }}>

          {/* 左：メインエリア */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>

            {/* 基本設定 */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>基本設定</div>
              </div>
              <div style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div>
                  <label style={labelStyle}>
                    従業員向けテンプレート名（従業員にも公開されます）
                    <span style={{ color: '#ef4444', marginLeft: '0.5rem' }}>必須</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                    placeholder="例：雇用契約書、条件通知書"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>管理者向けテンプレート名（従業員には公開されません）</label>
                  <input
                    type="text"
                    value={form.admin_name}
                    onChange={(e) => setForm(f => ({ ...f, admin_name: e.target.value }))}
                    placeholder="例：雇用契約書（正社員2020入社以降）、条件通知書（外国籍アルバイト用）"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>このテンプレートで作成される書類のタイプ</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '1.2rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        checked={form.requires_agreement}
                        onChange={() => setForm(f => ({ ...f, requires_agreement: true }))}
                        style={{ marginTop: '0.3rem', accentColor: '#667eea', width: '18px', height: '18px' }}
                      />
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>合意が必要な書類</div>
                        <div style={{ fontSize: '1.3rem', color: '#777', marginTop: '0.3rem' }}>
                          従業員に書類の合意を行なってもらう必要のある書類を作成するためのテンプレートです。<br />
                          雇用契約と労働条件通知を併用する場合はこちらを選択してください。<br />
                          例）雇用契約書、秘密保持契約書
                        </div>
                      </div>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: '1.2rem', cursor: 'pointer' }}>
                      <input
                        type="radio"
                        checked={!form.requires_agreement}
                        onChange={() => setForm(f => ({ ...f, requires_agreement: false }))}
                        style={{ marginTop: '0.3rem', accentColor: '#667eea', width: '18px', height: '18px' }}
                      />
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>合意が要らない書類</div>
                        <div style={{ fontSize: '1.3rem', color: '#777', marginTop: '0.3rem' }}>
                          従業員に通知し既読の確認のみで完了する書類を作成するためのテンプレートです。<br />
                          例）辞令、労働条件通知
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
                <div>
                  <label style={labelStyle}>作成者</label>
                  <input
                    type="text"
                    value={form.created_by}
                    onChange={(e) => setForm(f => ({ ...f, created_by: e.target.value }))}
                    placeholder="作成者名"
                    style={{ ...inputStyle, maxWidth: '300px' }}
                  />
                </div>
              </div>
            </div>

            {/* レイアウト（エディタ） */}
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white' }}>
                  レイアウト <span style={{ fontSize: '1.2rem', fontWeight: 400, marginLeft: '0.5rem', opacity: 0.8 }}>必須</span>
                </div>
              </div>
              <div style={{ padding: '2rem' }}>
                <div style={{ fontSize: '1.3rem', color: '#777', marginBottom: '1.5rem', background: '#fffbeb', padding: '1rem 1.5rem', borderRadius: '0.8rem', borderLeft: '3px solid #f59e0b' }}>
                  💡 右側のパネルから従業員情報を変数として挿入できます。変数は書類送付時に実際の従業員データに置換されます。
                </div>
                <DocumentEditor content={content} onChange={setContent} />
              </div>
            </div>

            {/* 保存ボタン */}
            <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end' }}>
              <button
                onClick={() => router.push('/dashboard/documents/templates')}
                style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                キャンセル
              </button>
              <button
                onClick={() => handleSave('未使用')}
                disabled={saving}
                style={{ padding: '1.2rem 3rem', background: '#f3f4f6', color: '#374151', border: '2px solid #d1d5db', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}
              >
                下書き保存
              </button>
              <button
                onClick={() => handleSave('使用中')}
                disabled={saving}
                style={{
                  padding: '1.2rem 3rem',
                  background: saving ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '1rem',
                  fontSize: '1.6rem',
                  fontWeight: 'bold',
                  cursor: saving ? 'not-allowed' : 'pointer',
                  boxShadow: saving ? 'none' : '0 4px 15px rgba(102,126,234,0.4)',
                }}
              >
                {saving ? '保存中...' : '作成する'}
              </button>
            </div>
          </div>

          {/* 右：変数パネル */}
          <div style={{ position: 'sticky', top: '2rem' }}>
            <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'white' }}>従業員項目を挿入</div>
                <div style={{ fontSize: '1.1rem', color: 'rgba(255,255,255,0.7)', marginTop: '0.3rem' }}>クリックでエディタに挿入</div>
              </div>

              {/* カテゴリタブ */}
              <div style={{ display: 'flex', borderBottom: '2px solid #e5e7eb' }}>
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    style={{
                      flex: 1,
                      padding: '1rem 0.5rem',
                      background: activeCategory === cat ? '#f0f0ff' : 'white',
                      color: activeCategory === cat ? '#667eea' : '#666',
                      border: 'none',
                      borderBottom: activeCategory === cat ? '2px solid #667eea' : '2px solid transparent',
                      fontSize: '1.2rem',
                      fontWeight: activeCategory === cat ? 700 : 400,
                      cursor: 'pointer',
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* 変数リスト */}
              <div style={{ padding: '1rem' }}>
                {filteredVars.map(v => (
                  <div
                    key={v.variable}
                    onClick={() => {
                      // クリップボードにコピー
                      navigator.clipboard.writeText(v.variable).then(() => {
                        // 一時的なフィードバック表示のためにアラートは使わず、コピー成功を表示
                      })
                    }}
                    style={{ display: 'flex', flexDirection: 'column', padding: '1rem', marginBottom: '0.5rem', background: '#f9fafb', borderRadius: '0.8rem', cursor: 'pointer', border: '1px solid transparent', transition: 'all 0.15s' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = '#e0e7ff'
                      e.currentTarget.style.border = '1px solid #667eea'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = '#f9fafb'
                      e.currentTarget.style.border = '1px solid transparent'
                    }}
                    title="クリックでコピー"
                  >
                    <div style={{ fontSize: '1.3rem', fontWeight: 600, color: '#333' }}>{v.label}</div>
                    <div style={{ fontSize: '1.1rem', color: '#667eea', fontFamily: 'monospace', marginTop: '0.2rem' }}>{v.variable}</div>
                  </div>
                ))}
              </div>

              <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e5e7eb', fontSize: '1.1rem', color: '#999', lineHeight: 1.6 }}>
                💡 変数をクリックするとコピーされます。エディタ内の挿入したい箇所にペースト（Ctrl+V）してください。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
