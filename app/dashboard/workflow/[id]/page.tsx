'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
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
  updated_at: string | null
  approved_at: string | null
  approved_by: string | null
  rejection_reason: string | null
}

const typeIcon: Record<string, string> = {
  '住所変更': '🏠', '扶養追加': '👨‍👩‍👧', '扶養削除': '👤', '氏名変更': '✍️', '通勤経路変更': '🚃',
}
const statusColor: Record<string, { bg: string; text: string; border: string }> = {
  '申請中':   { bg: '#fef3c7', text: '#92400e', border: '#f59e0b' },
  '再申請中':  { bg: '#fff7ed', text: '#b45309', border: '#d97706' },
  '承認済み':  { bg: '#d1fae5', text: '#065f46', border: '#10b981' },
  '差し戻し':  { bg: '#fee2e2', text: '#991b1b', border: '#ef4444' },
}

function Field({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div style={{ marginBottom: '1.2rem' }}>
      <div style={{ fontSize: '1.2rem', color: '#999', fontWeight: 600, marginBottom: '0.3rem' }}>{label}</div>
      <div style={{ fontSize: '1.6rem', color: '#333', fontWeight: 500 }}>{value}</div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: '#f8f9fa', borderRadius: '1rem', padding: '2rem', marginBottom: '1.5rem' }}>
      <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#667eea', marginBottom: '1.5rem', paddingBottom: '0.8rem', borderBottom: '2px solid #e5e7eb' }}>{title}</div>
      {children}
    </div>
  )
}

export default function WorkflowDetailPage() {
  const router = useRouter()
  const params = useParams()
  const id = params?.id as string

  const [wf, setWf] = useState<WorkflowRequest | null>(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [showRejectModal, setShowRejectModal] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null)
  const [attachmentUrl, setAttachmentUrl] = useState<string | null>(null)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)

  useEffect(() => { fetchDetail(); checkSuperAdmin() }, [id])

  async function fetchDetail() {
    setLoading(true)
    const { data } = await supabase
      .from('workflow_requests')
      .select('*')
      .eq('id', id)
      .single()
    if (data) {
      setWf(data)
      if (data.attachment_url) {
        const { data: signed } = await supabase.storage
          .from('workflow-attachments')
          .createSignedUrl(data.attachment_url, 3600)
        setAttachmentUrl(signed?.signedUrl || null)
      }
    }
    setLoading(false)
  }

  async function checkSuperAdmin() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      const { data: emp } = await supabase.from('employees').select('role_id').eq('email', user.email).single()
      if (!emp?.role_id) return
      const { data: role } = await supabase.from('roles').select('name').eq('id', emp.role_id).single()
      setIsSuperAdmin(role?.name === '全権管理者')
    } catch { /* ignore */ }
  }

  async function handleDelete() {
    if (!wf) return
    setProcessing(true)
    try {
      const { error } = await supabase.from('workflow_requests').delete().eq('id', wf.id)
      if (error) throw error
      showToast('申請を削除しました', 'success')
      setTimeout(() => router.push('/dashboard/workflow'), 1500)
    } catch (e) {
      showToast(e instanceof Error ? e.message : '削除に失敗しました', 'error')
    } finally {
      setProcessing(false)
      setShowDeleteConfirm(false)
    }
  }

  function showToast(msg: string, type: 'success' | 'error') {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  async function handleApprove() {
    if (!wf) return
    setProcessing(true)
    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const res = await fetch(`/api/workflow/${wf.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${sessionData?.session?.access_token}` },
        body: JSON.stringify({ approvedBy: '管理者' }),
      })
      if (res.ok) {
        showToast('承認しました。従業員情報に反映されました。', 'success')
      } else {
        const json = await res.json().catch(() => ({}))
        showToast((json as Record<string, string>).error || '承認に失敗しました', 'error')
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : '承認に失敗しました', 'error')
    } finally {
      setProcessing(false)
      await fetchDetail().catch(() => {})
    }
  }

  async function handleReject() {
    if (!wf) return
    setProcessing(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const res = await fetch(`/api/workflow/${wf.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token}` },
        body: JSON.stringify({ rejectedBy: '管理者', reason: rejectReason }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || '差し戻しに失敗しました')
      showToast('差し戻しました。', 'success')
      setShowRejectModal(false)
      setRejectReason('')
      await fetchDetail()
    } catch (e) {
      showToast(e instanceof Error ? e.message : '差し戻しに失敗しました', 'error')
    } finally {
      setProcessing(false)
    }
  }

  function renderRequestData(wf: WorkflowRequest) {
    const rd = wf.request_data || {}

    if (wf.type === '住所変更') {
      return (
        <>
          <Section title="変更情報">
            <Field label="変更日" value={rd.changed_date} />
          </Section>
          <Section title="現住所">
            <Field label="郵便番号" value={rd.current_postal_code ? `〒${rd.current_postal_code.slice(0,3)}-${rd.current_postal_code.slice(3)}` : undefined} />
            <Field label="都道府県" value={rd.current_prefecture} />
            <Field label="市区町村" value={rd.current_city} />
            <Field label="丁目・番地" value={rd.current_street} />
            <Field label="建物名・部屋番号" value={rd.current_building} />
            <Field label="住所（ヨミガナ）" value={rd.cur_address_yomigana} />
            <Field label="世帯主の氏名" value={rd.household_head_name} />
            <Field label="世帯主の続柄" value={rd.household_head_relationship} />
          </Section>
          <Section title="住民票住所">
            {rd.jumin_same === 'true' ? (
              <div style={{ color: '#666', fontSize: '1.5rem' }}>現住所と同じ</div>
            ) : (
              <>
                <Field label="郵便番号" value={rd.jumin_postal_code} />
                <Field label="都道府県" value={rd.jumin_prefecture} />
                <Field label="市区町村" value={rd.jumin_city} />
                <Field label="番地" value={rd.jumin_street} />
                <Field label="建物名・部屋番号" value={rd.jumin_building} />
              </>
            )}
          </Section>
          {(rd.commute_route || rd.commute1_fee || rd.commute2_fee) && (
            <Section title="通勤手当">
              {rd.commute_route && (
                <div style={{ marginBottom: '1.2rem' }}>
                  <div style={{ fontSize: '1.2rem', color: '#999', fontWeight: 600, marginBottom: '0.3rem' }}>通勤経路</div>
                  <div style={{ fontSize: '1.5rem', color: '#333', whiteSpace: 'pre-wrap' }}>{rd.commute_route}</div>
                </div>
              )}
              {(rd.commute1_fee || rd.commute1_period || rd.commute1_oneway) && (
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ fontSize: '1.2rem', color: '#999', fontWeight: 700, marginBottom: '0.5rem' }}>通勤手当1</div>
                  <Field label="定期券代" value={rd.commute1_fee ? `${Number(rd.commute1_fee).toLocaleString()}円` : undefined} />
                  <Field label="期間" value={rd.commute1_period} />
                  <Field label="片道運賃" value={rd.commute1_oneway ? `${Number(rd.commute1_oneway).toLocaleString()}円` : undefined} />
                </div>
              )}
              {(rd.commute2_fee || rd.commute2_period || rd.commute2_oneway) && (
                <div>
                  <div style={{ fontSize: '1.2rem', color: '#999', fontWeight: 700, marginBottom: '0.5rem' }}>通勤手当2</div>
                  <Field label="定期券代" value={rd.commute2_fee ? `${Number(rd.commute2_fee).toLocaleString()}円` : undefined} />
                  <Field label="期間" value={rd.commute2_period} />
                  <Field label="片道運賃" value={rd.commute2_oneway ? `${Number(rd.commute2_oneway).toLocaleString()}円` : undefined} />
                </div>
              )}
            </Section>
          )}
          {(rd.emergency_last_name || rd.emergency_first_name || rd.emergency_phone) && (
            <Section title="緊急連絡先">
              <Field label="氏名" value={[rd.emergency_last_name, rd.emergency_first_name].filter(Boolean).join(' ')} />
              <Field label="続柄" value={rd.emergency_relationship} />
              <Field label="電話番号" value={rd.emergency_phone} />
              <Field label="住所" value={[rd.emergency_prefecture, rd.emergency_city, rd.emergency_street, rd.emergency_building].filter(Boolean).join(' ')} />
            </Section>
          )}
          {attachmentUrl && (
            <Section title="添付書類">
              {/\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(attachmentUrl) ? (
                <img src={attachmentUrl} alt="添付画像" style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '0.8rem', border: '1px solid #e5e7eb', objectFit: 'contain', display: 'block' }} />
              ) : (
                <a href={attachmentUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#667eea', textDecoration: 'underline', fontSize: '1.5rem' }}>📎 添付ファイルを開く</a>
              )}
            </Section>
          )}
        </>
      )
    }

    if (wf.type === '扶養追加') {
      return (
        <>
          <Section title="扶養者情報">
            <Field label="続柄" value={rd.relationship} />
            <Field label="氏名" value={rd.last_name && rd.first_name ? `${rd.last_name} ${rd.first_name}` : (rd.last_name || rd.first_name)} />
            <Field label="氏名（ヨミガナ）" value={rd.last_name_kana && rd.first_name_kana ? `${rd.last_name_kana} ${rd.first_name_kana}` : undefined} />
            <Field label="生年月日" value={rd.birth_date} />
            <Field label="性別" value={rd.gender} />
            <Field label="電話番号" value={rd.phone} />
            <Field label="職業" value={rd.occupation} />
          </Section>
          <Section title="扶養状況">
            <Field label="居住区分" value={rd.residence} />
            <Field label="年収見込み" value={rd.annual_estimated_income ? `${Number(rd.annual_estimated_income).toLocaleString()}円` : undefined} />
          </Section>
          <Section title="社会保険の扶養状況">
            <Field label="社会保険上の扶養" value={rd.social_insurance_status} />
            <Field label="社会保険の被扶養者になった日" value={rd.social_insurance_start_date} />
            <Field label="社会保険の扶養に追加された理由" value={rd.social_insurance_reason} />
          </Section>
          <Section title="税法上の扶養状況">
            <Field label="税法上の扶養" value={rd.tax_status} />
            <Field label="税法上の被扶養者になった日" value={rd.tax_start_date} />
            <Field label="税法上の扶養に追加された理由" value={rd.tax_reason} />
          </Section>
          {attachmentUrl && (
            <Section title="添付書類">
              {/\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(attachmentUrl) ? (
                <img src={attachmentUrl} alt="添付画像" style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '0.8rem', border: '1px solid #e5e7eb', objectFit: 'contain', display: 'block' }} />
              ) : (
                <a href={attachmentUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#667eea', textDecoration: 'underline', fontSize: '1.5rem' }}>📎 添付ファイルを開く</a>
              )}
            </Section>
          )}
        </>
      )
    }

    if (wf.type === '扶養削除') {
      return (
        <>
          <Section title="削除対象">
            <Field label="扶養者名" value={rd.family_member_name} />
          </Section>
          <Section title="社会保険の扶養">
            <Field label="社会保険の扶養から外れた日" value={rd.social_insurance_end_date} />
            <Field label="社会保険の扶養を外れた理由" value={rd.social_insurance_deletion_reason} />
          </Section>
          <Section title="税法上の扶養">
            <Field label="税法上の扶養から外れた日" value={rd.tax_end_date} />
            <Field label="税法上の扶養を外れた理由" value={rd.tax_deletion_reason} />
          </Section>
          {attachmentUrl && (
            <Section title="添付書類">
              {/\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(attachmentUrl) ? (
                <img src={attachmentUrl} alt="添付画像" style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '0.8rem', border: '1px solid #e5e7eb', objectFit: 'contain', display: 'block' }} />
              ) : (
                <a href={attachmentUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#667eea', textDecoration: 'underline', fontSize: '1.5rem' }}>📎 添付ファイルを開く</a>
              )}
            </Section>
          )}
        </>
      )
    }

    if (wf.type === '氏名変更') {
      return (
        <>
          <Section title="変更前">
            <Field label="旧氏名" value={rd.old_full_name} />
          </Section>
          <Section title="変更後">
            <Field label="新しい姓" value={rd.new_last_name} />
            <Field label="新しい名" value={rd.new_first_name} />
            <Field label="新しい姓（ヨミガナ）" value={rd.new_last_name_kana} />
            <Field label="新しい名（ヨミガナ）" value={rd.new_first_name_kana} />
            <Field label="変更日" value={rd.changed_date} />
            <Field label="変更理由" value={rd.name_change_reason} />
          </Section>
          {(rd.business_name_enabled) && (
            <Section title="ビジネスネーム">
              <Field label="使用可否" value={rd.business_name_enabled} />
              {rd.business_name_enabled === '使用する' && (
                <>
                  <Field label="ビジネスネーム（姓）" value={rd.business_last_name} />
                  <Field label="ビジネスネーム（名）" value={rd.business_first_name} />
                  {(rd.business_last_name_kana || rd.business_first_name_kana) && (
                    <>
                      <Field label="ビジネスネーム（姓）ヨミガナ" value={rd.business_last_name_kana} />
                      <Field label="ビジネスネーム（名）ヨミガナ" value={rd.business_first_name_kana} />
                    </>
                  )}
                </>
              )}
            </Section>
          )}
          {attachmentUrl && (
            <Section title="添付書類">
              {/\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(attachmentUrl) ? (
                <img src={attachmentUrl} alt="添付画像" style={{ maxWidth: '100%', maxHeight: '400px', borderRadius: '0.8rem', border: '1px solid #e5e7eb', objectFit: 'contain', display: 'block' }} />
              ) : (
                <a href={attachmentUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#667eea', textDecoration: 'underline', fontSize: '1.5rem' }}>📎 添付ファイルを開く</a>
              )}
            </Section>
          )}
        </>
      )
    }

    if (wf.type === '通勤経路変更') {
      return (
        <>
          <Section title="通勤経路">
            {rd.commute_route && (
              <div style={{ marginBottom: '1.2rem' }}>
                <div style={{ fontSize: '1.2rem', color: '#999', fontWeight: 600, marginBottom: '0.3rem' }}>通勤経路</div>
                <div style={{ fontSize: '1.5rem', color: '#333', whiteSpace: 'pre-wrap' }}>{rd.commute_route}</div>
              </div>
            )}
          </Section>
          {(rd.commute1_fee || rd.commute1_period || rd.commute1_oneway) && (
            <Section title="通勤手当1">
              <Field label="定期券代" value={rd.commute1_fee ? `${Number(rd.commute1_fee).toLocaleString()}円` : undefined} />
              <Field label="期間" value={rd.commute1_period} />
              <Field label="片道運賃" value={rd.commute1_oneway ? `${Number(rd.commute1_oneway).toLocaleString()}円` : undefined} />
            </Section>
          )}
          {(rd.commute2_fee || rd.commute2_period || rd.commute2_oneway) && (
            <Section title="通勤手当2">
              <Field label="定期券代" value={rd.commute2_fee ? `${Number(rd.commute2_fee).toLocaleString()}円` : undefined} />
              <Field label="期間" value={rd.commute2_period} />
              <Field label="片道運賃" value={rd.commute2_oneway ? `${Number(rd.commute2_oneway).toLocaleString()}円` : undefined} />
            </Section>
          )}
          <Section title="変更情報">
            <Field label="変更日" value={rd.changed_date} />
          </Section>
        </>
      )
    }

    // フォールバック: JSON表示
    return (
      <Section title="申請内容">
        <pre style={{ fontSize: '1.3rem', color: '#333', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {JSON.stringify(rd, null, 2)}
        </pre>
      </Section>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* Toast */}
        {toast && (
          <div style={{
            position: 'fixed', top: '2rem', right: '2rem', zIndex: 9999,
            background: toast.type === 'success' ? '#10b981' : '#ef4444',
            color: 'white', padding: '1.2rem 2rem', borderRadius: '1rem',
            fontSize: '1.5rem', fontWeight: 600,
            boxShadow: '0 4px 20px rgba(0,0,0,0.2)',
          }}>
            {toast.type === 'success' ? '✅' : '❌'} {toast.msg}
          </div>
        )}

        {/* 削除確認モーダル */}
        {showDeleteConfirm && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', width: '45rem', maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#333', margin: '0 0 1rem' }}>申請を削除しますか？</h2>
              <p style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2rem' }}>この操作は取り消せません。申請データが完全に削除されます。</p>
              <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end' }}>
                <button onClick={() => setShowDeleteConfirm(false)} style={{ padding: '1rem 2.5rem', background: '#f3f4f6', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 600, cursor: 'pointer' }}>キャンセル</button>
                <button onClick={handleDelete} disabled={processing} style={{ padding: '1rem 2.5rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 600, cursor: 'pointer', opacity: processing ? 0.7 : 1 }}>
                  {processing ? '削除中...' : '削除する'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 差し戻しモーダル */}
        {showRejectModal && (
          <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9000,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', width: '50rem', maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#333', margin: '0 0 1rem' }}>差し戻し理由</h2>
              <p style={{ fontSize: '1.4rem', color: '#666', marginBottom: '2rem' }}>申請者へ送信される差し戻し理由を入力してください。</p>
              <textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="差し戻しの理由を入力してください..."
                style={{
                  width: '100%', height: '12rem', padding: '1.2rem', fontSize: '1.5rem',
                  border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none',
                  boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit',
                }}
              />
              <div style={{ display: 'flex', gap: '1.5rem', marginTop: '2rem', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => { setShowRejectModal(false); setRejectReason('') }}
                  style={{ padding: '1rem 2.5rem', background: '#f3f4f6', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  キャンセル
                </button>
                <button
                  onClick={handleReject}
                  disabled={processing}
                  style={{ padding: '1rem 2.5rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 600, cursor: 'pointer', opacity: processing ? 0.7 : 1 }}
                >
                  {processing ? '処理中...' : '差し戻す'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ヘッダー */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '3rem' }}>
          <button
            onClick={() => router.push('/dashboard/workflow')}
            style={{ padding: '0.8rem 1.5rem', background: 'white', border: '2px solid #e5e7eb', borderRadius: '0.8rem', fontSize: '1.4rem', cursor: 'pointer', color: '#666' }}
          >
            ← 一覧に戻る
          </button>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', margin: 0 }}>申請詳細</h1>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '6rem', fontSize: '1.6rem', color: '#666' }}>読み込み中...</div>
        ) : !wf ? (
          <div style={{ textAlign: 'center', padding: '6rem', fontSize: '1.6rem', color: '#999' }}>申請が見つかりません</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 36rem', gap: '3rem', alignItems: 'start' }}>

            {/* 左: 申請内容 */}
            <div>
              {/* 申請ヘッダー */}
              <div style={{ background: 'white', padding: '2.5rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '1.5rem' }}>
                  <div style={{
                    width: '6rem', height: '6rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    borderRadius: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2.8rem', flexShrink: 0,
                  }}>
                    {typeIcon[wf.type] || '📋'}
                  </div>
                  <div>
                    <div style={{ fontSize: '2.4rem', fontWeight: 900, color: '#333' }}>{wf.type}</div>
                    <div style={{ fontSize: '1.4rem', color: '#666', marginTop: '0.3rem' }}>👤 {wf.employee_name || '（名前なし）'}</div>
                  </div>
                  <div style={{ marginLeft: 'auto' }}>
                    {(() => {
                      const sc = statusColor[wf.status] || { bg: '#f3f4f6', text: '#374151', border: '#d1d5db' }
                      return (
                        <span style={{
                          padding: '0.6rem 1.5rem', background: sc.bg, color: sc.text,
                          border: `2px solid ${sc.border}`, borderRadius: '1rem',
                          fontSize: '1.5rem', fontWeight: 700,
                        }}>
                          {wf.status}
                        </span>
                      )
                    })()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '2rem', fontSize: '1.3rem', color: '#999', flexWrap: 'wrap' }}>
                  <span>📅 申請日: {new Date(wf.created_at).toLocaleString('ja-JP')}</span>
                  {wf.approved_at && <span>✅ 承認日: {new Date(wf.approved_at).toLocaleString('ja-JP')}</span>}
                  {wf.approved_by && <span>👤 承認者: {wf.approved_by}</span>}
                </div>
              </div>

              {/* 申請内容詳細 */}
              <div style={{ background: 'white', padding: '2.5rem 3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
                <h2 style={{ fontSize: '1.8rem', fontWeight: 700, color: '#333', margin: '0 0 2rem', paddingBottom: '1rem', borderBottom: '2px solid #f3f4f6' }}>申請内容</h2>
                {renderRequestData(wf)}
              </div>

              {/* 差し戻し理由（差し戻しの場合） */}
              {wf.status === '差し戻し' && wf.rejection_reason && (
                <div style={{ background: '#fff5f5', border: '2px solid #feb2b2', padding: '2rem 2.5rem', borderRadius: '1.5rem', marginTop: '2rem' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#c53030', marginBottom: '0.8rem' }}>🔄 差し戻し理由</div>
                  <div style={{ fontSize: '1.5rem', color: '#333', lineHeight: 1.7 }}>{wf.rejection_reason}</div>
                </div>
              )}
            </div>

            {/* 右: アクションパネル */}
            <div>
              {/* 従業員情報リンク */}
              {wf.employee_id && (
                <div style={{ background: 'white', padding: '2rem 2.5rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '2rem' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#333', marginBottom: '1.2rem' }}>👤 申請者</div>
                  <div style={{ fontSize: '1.6rem', color: '#333', fontWeight: 600, marginBottom: '1rem' }}>{wf.employee_name}</div>
                  <button
                    onClick={() => router.push(`/dashboard/employees/${wf.employee_id}`)}
                    style={{ width: '100%', padding: '1rem', background: '#f3f4f6', color: '#667eea', border: '2px solid #e5e7eb', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}
                  >
                    従業員詳細を見る →
                  </button>
                </div>
              )}

              {/* 承認・差し戻しアクション */}
              {(wf.status === '申請中' || wf.status === '再申請中') && (
                <div style={{ background: 'white', padding: '2rem 2.5rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '2rem' }}>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#333', marginBottom: '1.5rem' }}>承認操作</div>
                  <button
                    onClick={handleApprove}
                    disabled={processing}
                    style={{
                      width: '100%', padding: '1.4rem', marginBottom: '1rem',
                      background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                      color: 'white', border: 'none', borderRadius: '1rem',
                      fontSize: '1.6rem', fontWeight: 700, cursor: 'pointer',
                      boxShadow: '0 4px 15px rgba(16,185,129,0.4)',
                      opacity: processing ? 0.7 : 1,
                    }}
                  >
                    {processing ? '処理中...' : '✅ 承認する'}
                  </button>
                  <button
                    onClick={() => setShowRejectModal(true)}
                    disabled={processing}
                    style={{
                      width: '100%', padding: '1.4rem',
                      background: 'white', color: '#ef4444',
                      border: '2px solid #ef4444', borderRadius: '1rem',
                      fontSize: '1.6rem', fontWeight: 700, cursor: 'pointer',
                      opacity: processing ? 0.7 : 1,
                    }}
                  >
                    🔄 差し戻す
                  </button>
                  <p style={{ fontSize: '1.2rem', color: '#999', marginTop: '1rem', textAlign: 'center' }}>
                    承認すると従業員情報に自動反映されます
                  </p>
                </div>
              )}

              {/* 承認済み表示 */}
              {wf.status === '承認済み' && (
                <div style={{ background: '#f0fdf4', border: '2px solid #10b981', padding: '2rem 2.5rem', borderRadius: '1.5rem', marginBottom: '2rem', textAlign: 'center' }}>
                  <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>✅</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#065f46' }}>承認済み</div>
                  <div style={{ fontSize: '1.3rem', color: '#666', marginTop: '0.5rem' }}>従業員情報に反映済みです</div>
                </div>
              )}

              {/* 全権管理者：削除ボタン（全ステータス対応） */}
              {isSuperAdmin && (
                <div style={{ background: 'white', padding: '2rem 2.5rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '2rem' }}>
                  <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '1rem' }}>全権管理者操作</div>
                  <button
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={processing}
                    style={{ width: '100%', padding: '1.2rem', background: 'white', color: '#ef4444', border: '2px solid #ef4444', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer', opacity: processing ? 0.7 : 1 }}
                  >
                    🗑 申請を削除する
                  </button>
                </div>
              )}

              {/* 差し戻し済み表示 */}
              {wf.status === '差し戻し' && (
                <div style={{ background: '#fef2f2', border: '2px solid #ef4444', padding: '2rem 2.5rem', borderRadius: '1.5rem', marginBottom: '2rem', textAlign: 'center' }}>
                  <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🔄</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#991b1b' }}>差し戻し済み</div>
                  <div style={{ fontSize: '1.3rem', color: '#666', marginTop: '0.5rem' }}>申請者にメールで通知済みです</div>
                </div>
              )}

              {/* 申請情報サマリー */}
              <div style={{ background: 'white', padding: '2rem 2.5rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#333', marginBottom: '1.2rem' }}>申請情報</div>
                <div style={{ fontSize: '1.3rem', color: '#666', lineHeight: 2 }}>
                  <div>🆔 申請ID: <strong style={{ color: '#333' }}>{wf.id}</strong></div>
                  <div>📋 申請タイプ: <strong style={{ color: '#333' }}>{wf.type}</strong></div>
                  <div>📅 申請日: <strong style={{ color: '#333' }}>{new Date(wf.created_at).toLocaleDateString('ja-JP')}</strong></div>
                  {wf.updated_at && (
                    <div>🔄 更新日: <strong style={{ color: '#333' }}>{new Date(wf.updated_at).toLocaleDateString('ja-JP')}</strong></div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
