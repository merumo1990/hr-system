'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

type CompanyInfo = {
  id: number
  company_name: string | null
  phone: string | null
  postal_code: string | null
  prefecture: string | null
  city: string | null
  street: string | null
  building: string | null
  representative_name: string | null
  representative_name_kana: string | null
  representative_email: string | null
  industry_major: string | null
  industry_minor: string | null
}

type Office = {
  id: number
  name: string
  postal_code: string | null
  prefecture: string | null
  city: string | null
  street: string | null
  building: string | null
  phone: string | null
  is_headquarters: boolean
}

const EMPTY_OFFICE: Omit<Office, 'id'> = {
  name: '',
  postal_code: '',
  prefecture: '',
  city: '',
  street: '',
  building: '',
  phone: '',
  is_headquarters: false,
}

interface EGovNumbers {
  koyoJigyoshoNumber: string
  shakaiSeiriKigo: string
  shakaiJigyoshoNumber: string
}

const EMPTY_EGOV: EGovNumbers = { koyoJigyoshoNumber: '', shakaiSeiriKigo: '', shakaiJigyoshoNumber: '' }
const LS_KEY = 'ignis_egov_company'

export default function CompanySettingsPage() {
  const [company, setCompany] = useState<CompanyInfo | null>(null)
  const [offices, setOffices] = useState<Office[]>([])
  const [loading, setLoading] = useState(true)
  const [editingCompany, setEditingCompany] = useState(false)
  const [egovNumbers, setEgovNumbers] = useState<EGovNumbers>(EMPTY_EGOV)
  const [editingEgov, setEditingEgov] = useState(false)
  const [egovForm, setEgovForm] = useState<EGovNumbers>(EMPTY_EGOV)
  const [egovSaved, setEgovSaved] = useState(false)
  const [companyForm, setCompanyForm] = useState<Omit<CompanyInfo, 'id'>>({
    company_name: '', phone: '', postal_code: '', prefecture: '', city: '',
    street: '', building: '', representative_name: '', representative_name_kana: '',
    representative_email: '', industry_major: '', industry_minor: '',
  })
  const [savingCompany, setSavingCompany] = useState(false)
  const [officeModal, setOfficeModal] = useState<{ mode: 'new' | 'edit'; data: Omit<Office, 'id'>; id?: number } | null>(null)
  const [savingOffice, setSavingOffice] = useState(false)
  const [deletingOfficeId, setDeletingOfficeId] = useState<number | null>(null)

  useEffect(() => {
    fetchAll()
    try {
      const saved = localStorage.getItem(LS_KEY)
      if (saved) setEgovNumbers(JSON.parse(saved))
    } catch { /* ignore */ }
  }, [])

  async function fetchAll() {
    setLoading(true)
    const [ciRes, offRes] = await Promise.all([
      supabase.from('company_info').select('*').eq('id', 1).maybeSingle(),
      supabase.from('offices').select('*').order('id'),
    ])
    setCompany(ciRes.data ?? null)
    setOffices(offRes.data ?? [])
    setLoading(false)
  }

  function openCompanyEdit() {
    setCompanyForm({
      company_name: company?.company_name ?? '',
      phone: company?.phone ?? '',
      postal_code: company?.postal_code ?? '',
      prefecture: company?.prefecture ?? '',
      city: company?.city ?? '',
      street: company?.street ?? '',
      building: company?.building ?? '',
      representative_name: company?.representative_name ?? '',
      representative_name_kana: company?.representative_name_kana ?? '',
      representative_email: company?.representative_email ?? '',
      industry_major: company?.industry_major ?? '',
      industry_minor: company?.industry_minor ?? '',
    })
    setEditingCompany(true)
  }

  async function saveCompany() {
    setSavingCompany(true)
    const { data: existing } = await supabase.from('company_info').select('id').eq('id', 1).maybeSingle()
    if (!existing) {
      const { error: insertErr } = await supabase.from('company_info').insert({ id: 1, company_name: companyForm.company_name })
      if (insertErr) { alert('保存失敗: ' + insertErr.message); setSavingCompany(false); return }
    }
    const { error: baseErr } = await supabase.from('company_info').update({
      company_name: companyForm.company_name,
      phone: companyForm.phone,
      postal_code: companyForm.postal_code,
      prefecture: companyForm.prefecture,
      city: companyForm.city,
      street: companyForm.street,
      building: companyForm.building,
    }).eq('id', 1)
    if (baseErr) { alert('保存失敗: ' + baseErr.message); setSavingCompany(false); return }
    await supabase.from('company_info').update({
      representative_name: companyForm.representative_name,
      representative_name_kana: companyForm.representative_name_kana,
      representative_email: companyForm.representative_email,
    }).eq('id', 1)
    await supabase.from('company_info').update({
      industry_major: companyForm.industry_major,
      industry_minor: companyForm.industry_minor,
    }).eq('id', 1)
    await fetchAll()
    setEditingCompany(false)
    setSavingCompany(false)
  }

  async function saveOffice() {
    if (!officeModal) return
    if (!officeModal.data.name.trim()) { alert('事業所名は必須です'); return }
    setSavingOffice(true)
    const payload = { ...officeModal.data }
    let error
    if (officeModal.mode === 'new') {
      ;({ error } = await supabase.from('offices').insert(payload))
    } else {
      ;({ error } = await supabase.from('offices').update(payload).eq('id', officeModal.id!))
    }
    if (error) { alert('保存失敗: ' + error.message); setSavingOffice(false); return }
    await fetchAll()
    setOfficeModal(null)
    setSavingOffice(false)
  }

  function saveEgov() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(egovForm))
      setEgovNumbers(egovForm)
      setEditingEgov(false)
      setEgovSaved(true)
      setTimeout(() => setEgovSaved(false), 3000)
    } catch { alert('保存に失敗しました') }
  }

  async function deleteOffice(id: number) {
    if (!confirm('この事業所を削除しますか？')) return
    setDeletingOfficeId(id)
    await supabase.from('offices').delete().eq('id', id)
    await fetchAll()
    setDeletingOfficeId(null)
  }

  const inputStyle = {
    width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem',
    border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none',
    boxSizing: 'border-box' as const,
  }
  const labelStyle = {
    display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.5rem',
  }

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar />
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', color: '#666' }}>読み込み中...</div>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.4rem' }}>
              <Link href="/dashboard/settings" style={{ color: '#667eea', textDecoration: 'none' }}>設定</Link>
              {' › '}会社情報
            </div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, color: '#333' }}>会社情報</h1>
          </div>
        </div>

        {/* 基本情報 */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '2.5rem', overflow: 'hidden' }}>
          <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>基本情報</div>
            <button
              onClick={openCompanyEdit}
              style={{ padding: '0.7rem 1.8rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.5)', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}
            >
              ✏️ 基本情報を編集
            </button>
          </div>
          <div style={{ padding: '2.5rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
              <InfoItem label="社名" value={company?.company_name} />
              <InfoItem label="電話番号" value={company?.phone} />
              <InfoItem label="郵便番号" value={company?.postal_code} />
              <InfoItem label="住所" value={[company?.prefecture, company?.city, company?.street, company?.building].filter(Boolean).join(' ')} />
            </div>
            <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#555', marginBottom: '1.5rem' }}>代表者</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                <InfoItem label="氏名" value={company?.representative_name} />
                <InfoItem label="氏名（ヨミガナ）" value={company?.representative_name_kana} />
                <InfoItem label="メールアドレス" value={company?.representative_email} />
              </div>
            </div>
            <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#555', marginBottom: '1.5rem' }}>業種</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                <InfoItem label="大分類" value={company?.industry_major} />
                <InfoItem label="中分類" value={company?.industry_minor} />
              </div>
            </div>
          </div>
        </div>

        {/* 電子申請番号 */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '2.5rem', overflow: 'hidden' }}>
          <div style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>📮 電子申請番号</div>
              <div style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.75)', marginTop: '0.2rem' }}>e-Gov電子申請CSV作成時に自動入力されます</div>
            </div>
            <button
              onClick={() => { setEgovForm({ ...egovNumbers }); setEditingEgov(true) }}
              style={{ padding: '0.7rem 1.8rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.5)', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}
            >
              ✏️ 編集
            </button>
          </div>
          <div style={{ padding: '2.5rem' }}>
            {egovSaved && (
              <div style={{ background: '#d1fae5', border: '1px solid #6ee7b7', borderRadius: '0.8rem', padding: '1rem 1.5rem', marginBottom: '1.5rem', fontSize: '1.4rem', color: '#065f46', fontWeight: 600 }}>
                ✓ 保存しました
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
              <div>
                <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.4rem' }}>事業所番号（雇用保険）</div>
                <div style={{ fontSize: '1.5rem', color: egovNumbers.koyoJigyoshoNumber ? '#333' : '#bbb', fontWeight: egovNumbers.koyoJigyoshoNumber ? 500 : 400, fontFamily: 'monospace' }}>
                  {egovNumbers.koyoJigyoshoNumber || '未設定'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.4rem' }}>事業所整理記号（健康保険）</div>
                <div style={{ fontSize: '1.5rem', color: egovNumbers.shakaiSeiriKigo ? '#333' : '#bbb', fontWeight: egovNumbers.shakaiSeiriKigo ? 500 : 400, fontFamily: 'monospace' }}>
                  {egovNumbers.shakaiSeiriKigo || '未設定'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.4rem' }}>事業所番号（厚生年金保険）</div>
                <div style={{ fontSize: '1.5rem', color: egovNumbers.shakaiJigyoshoNumber ? '#333' : '#bbb', fontWeight: egovNumbers.shakaiJigyoshoNumber ? 500 : 400, fontFamily: 'monospace' }}>
                  {egovNumbers.shakaiJigyoshoNumber || '未設定'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 事業所一覧 */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
          <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'white' }}>事業所一覧</div>
            <button
              onClick={() => setOfficeModal({ mode: 'new', data: { ...EMPTY_OFFICE } })}
              style={{ padding: '0.7rem 1.8rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.5)', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}
            >
              ＋ 事業所を追加
            </button>
          </div>

          {offices.length === 0 ? (
            <div style={{ padding: '4rem', textAlign: 'center', color: '#999', fontSize: '1.5rem' }}>
              事業所が登録されていません
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f9fafb', borderBottom: '2px solid #e5e7eb' }}>
                    {['事業所名', '郵便番号', '住所', '電話番号', '本社', '操作'].map(h => (
                      <th key={h} style={{ padding: '1.2rem 1.5rem', textAlign: 'left', fontSize: '1.3rem', fontWeight: 700, color: '#555', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {offices.map(office => (
                    <tr key={office.id} style={{ borderBottom: '1px solid #e5e7eb' }}
                      onMouseEnter={e => (e.currentTarget.style.background = '#f9fafb')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'white')}
                    >
                      <td style={{ padding: '1.2rem 1.5rem', fontSize: '1.4rem', fontWeight: 600, color: '#333' }}>
                        {office.name}
                      </td>
                      <td style={{ padding: '1.2rem 1.5rem', fontSize: '1.4rem', color: '#555' }}>{office.postal_code || '—'}</td>
                      <td style={{ padding: '1.2rem 1.5rem', fontSize: '1.4rem', color: '#555' }}>
                        {[office.prefecture, office.city, office.street, office.building].filter(Boolean).join(' ') || '—'}
                      </td>
                      <td style={{ padding: '1.2rem 1.5rem', fontSize: '1.4rem', color: '#555' }}>{office.phone || '—'}</td>
                      <td style={{ padding: '1.2rem 1.5rem' }}>
                        {office.is_headquarters && (
                          <span style={{ padding: '0.3rem 0.8rem', background: '#e0e7ff', color: '#3730a3', borderRadius: '0.5rem', fontSize: '1.2rem', fontWeight: 600 }}>本社</span>
                        )}
                      </td>
                      <td style={{ padding: '1.2rem 1.5rem' }}>
                        <div style={{ display: 'flex', gap: '0.8rem' }}>
                          <button
                            onClick={() => setOfficeModal({ mode: 'edit', data: { name: office.name, postal_code: office.postal_code ?? '', prefecture: office.prefecture ?? '', city: office.city ?? '', street: office.street ?? '', building: office.building ?? '', phone: office.phone ?? '', is_headquarters: office.is_headquarters }, id: office.id })}
                            style={{ padding: '0.5rem 1.2rem', background: '#e0e7ff', color: '#3730a3', border: 'none', borderRadius: '0.6rem', fontSize: '1.3rem', cursor: 'pointer', fontWeight: 600 }}
                          >
                            編集
                          </button>
                          <button
                            onClick={() => deleteOffice(office.id)}
                            disabled={deletingOfficeId === office.id}
                            style={{ padding: '0.5rem 1.2rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '0.6rem', fontSize: '1.3rem', cursor: 'pointer', fontWeight: 600 }}
                          >
                            削除
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>

      {/* 基本情報編集モーダル */}
      {editingCompany && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}
          onClick={e => { if (e.target === e.currentTarget) setEditingCompany(false) }}
        >
          <div style={{ background: 'white', borderRadius: '2rem', width: '100%', maxWidth: '700px', maxHeight: '90vh', overflow: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 2.5rem', borderRadius: '2rem 2rem 0 0' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'white' }}>基本情報を編集</div>
            </div>
            <div style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <Field label="社名" value={companyForm.company_name ?? ''} onChange={v => setCompanyForm(f => ({ ...f, company_name: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
              <Field label="電話番号" value={companyForm.phone ?? ''} onChange={v => setCompanyForm(f => ({ ...f, phone: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
                <Field label="郵便番号" value={companyForm.postal_code ?? ''} onChange={v => setCompanyForm(f => ({ ...f, postal_code: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
                <Field label="都道府県" value={companyForm.prefecture ?? ''} onChange={v => setCompanyForm(f => ({ ...f, prefecture: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
              </div>
              <Field label="市区町村" value={companyForm.city ?? ''} onChange={v => setCompanyForm(f => ({ ...f, city: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
              <Field label="番地" value={companyForm.street ?? ''} onChange={v => setCompanyForm(f => ({ ...f, street: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
              <Field label="建物名・部屋番号（任意）" value={companyForm.building ?? ''} onChange={v => setCompanyForm(f => ({ ...f, building: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
              <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '1.5rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#555', marginBottom: '1rem' }}>代表者</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <Field label="氏名" value={companyForm.representative_name ?? ''} onChange={v => setCompanyForm(f => ({ ...f, representative_name: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
                    <Field label="氏名（ヨミガナ）" value={companyForm.representative_name_kana ?? ''} onChange={v => setCompanyForm(f => ({ ...f, representative_name_kana: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
                  </div>
                  <Field label="メールアドレス" value={companyForm.representative_email ?? ''} onChange={v => setCompanyForm(f => ({ ...f, representative_email: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
                </div>
              </div>
              <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '1.5rem' }}>
                <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#555', marginBottom: '1rem' }}>業種</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <Field label="大分類" value={companyForm.industry_major ?? ''} onChange={v => setCompanyForm(f => ({ ...f, industry_major: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
                  <Field label="中分類" value={companyForm.industry_minor ?? ''} onChange={v => setCompanyForm(f => ({ ...f, industry_minor: v }))} inputStyle={inputStyle} labelStyle={labelStyle} />
                </div>
              </div>
            </div>
            <div style={{ padding: '1.5rem 2.5rem', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <button onClick={() => setEditingCompany(false)} style={{ padding: '1rem 2.5rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 600, cursor: 'pointer' }}>キャンセル</button>
              <button onClick={saveCompany} disabled={savingCompany} style={{ padding: '1rem 2.5rem', background: savingCompany ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: savingCompany ? 'not-allowed' : 'pointer' }}>
                {savingCompany ? '保存中...' : '保存する'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 電子申請番号編集モーダル */}
      {editingEgov && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}
          onClick={e => { if (e.target === e.currentTarget) setEditingEgov(false) }}
        >
          <div style={{ background: 'white', borderRadius: '2rem', width: '100%', maxWidth: '600px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', padding: '2rem 2.5rem', borderRadius: '2rem 2rem 0 0' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'white' }}>📮 電子申請番号を編集</div>
              <div style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.8)', marginTop: '0.4rem' }}>電子申請CSV作成時に自動入力されます</div>
            </div>
            <div style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.8rem' }}>
              <div>
                <label style={labelStyle}>事業所番号（雇用保険）</label>
                <input type="text" value={egovForm.koyoJigyoshoNumber} onChange={e => setEgovForm(f => ({ ...f, koyoJigyoshoNumber: e.target.value }))} style={inputStyle} placeholder="例：1234-567890-0" />
                <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.4rem' }}>雇用保険被保険者資格取得・喪失届に使用</div>
              </div>
              <div>
                <label style={labelStyle}>事業所整理記号（健康保険）</label>
                <input type="text" value={egovForm.shakaiSeiriKigo} onChange={e => setEgovForm(f => ({ ...f, shakaiSeiriKigo: e.target.value }))} style={inputStyle} placeholder="例：01-ア" />
                <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.4rem' }}>健康保険・厚生年金保険資格取得・喪失届に使用</div>
              </div>
              <div>
                <label style={labelStyle}>事業所番号（厚生年金保険）</label>
                <input type="text" value={egovForm.shakaiJigyoshoNumber} onChange={e => setEgovForm(f => ({ ...f, shakaiJigyoshoNumber: e.target.value }))} style={inputStyle} placeholder="例：12345678" />
                <div style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.4rem' }}>健康保険・厚生年金保険資格取得・喪失届に使用</div>
              </div>
            </div>
            <div style={{ padding: '1.5rem 2.5rem', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <button onClick={() => setEditingEgov(false)} style={{ padding: '1rem 2.5rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 600, cursor: 'pointer' }}>キャンセル</button>
              <button onClick={saveEgov} style={{ padding: '1rem 2.5rem', background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>保存する</button>
            </div>
          </div>
        </div>
      )}

      {/* 事業所追加/編集モーダル */}
      {officeModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}
          onClick={e => { if (e.target === e.currentTarget) setOfficeModal(null) }}
        >
          <div style={{ background: 'white', borderRadius: '2rem', width: '100%', maxWidth: '600px', maxHeight: '90vh', overflow: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '2rem 2.5rem', borderRadius: '2rem 2rem 0 0' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'white' }}>{officeModal.mode === 'new' ? '事業所を追加' : '事業所を編集'}</div>
            </div>
            <div style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div>
                <label style={labelStyle}>事業所名 <span style={{ color: '#ef4444' }}>必須</span></label>
                <input type="text" value={officeModal.data.name} onChange={e => setOfficeModal(m => m ? { ...m, data: { ...m.data, name: e.target.value } } : m)} style={inputStyle} placeholder="例：東京本社" />
              </div>
              <Field label="電話番号" value={officeModal.data.phone ?? ''} onChange={v => setOfficeModal(m => m ? { ...m, data: { ...m.data, phone: v } } : m)} inputStyle={inputStyle} labelStyle={labelStyle} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
                <Field label="郵便番号" value={officeModal.data.postal_code ?? ''} onChange={v => setOfficeModal(m => m ? { ...m, data: { ...m.data, postal_code: v } } : m)} inputStyle={inputStyle} labelStyle={labelStyle} />
                <Field label="都道府県" value={officeModal.data.prefecture ?? ''} onChange={v => setOfficeModal(m => m ? { ...m, data: { ...m.data, prefecture: v } } : m)} inputStyle={inputStyle} labelStyle={labelStyle} />
              </div>
              <Field label="市区町村" value={officeModal.data.city ?? ''} onChange={v => setOfficeModal(m => m ? { ...m, data: { ...m.data, city: v } } : m)} inputStyle={inputStyle} labelStyle={labelStyle} />
              <Field label="番地" value={officeModal.data.street ?? ''} onChange={v => setOfficeModal(m => m ? { ...m, data: { ...m.data, street: v } } : m)} inputStyle={inputStyle} labelStyle={labelStyle} />
              <Field label="建物名・部屋番号（任意）" value={officeModal.data.building ?? ''} onChange={v => setOfficeModal(m => m ? { ...m, data: { ...m.data, building: v } } : m)} inputStyle={inputStyle} labelStyle={labelStyle} />
              <label style={{ display: 'flex', alignItems: 'center', gap: '1rem', cursor: 'pointer', fontSize: '1.4rem', fontWeight: 600, color: '#333' }}>
                <input type="checkbox" checked={officeModal.data.is_headquarters} onChange={e => setOfficeModal(m => m ? { ...m, data: { ...m.data, is_headquarters: e.target.checked } } : m)} style={{ width: '1.8rem', height: '1.8rem', cursor: 'pointer' }} />
                本社として登録
              </label>
            </div>
            <div style={{ padding: '1.5rem 2.5rem', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              <button onClick={() => setOfficeModal(null)} style={{ padding: '1rem 2.5rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 600, cursor: 'pointer' }}>キャンセル</button>
              <button onClick={saveOffice} disabled={savingOffice} style={{ padding: '1rem 2.5rem', background: savingOffice ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: savingOffice ? 'not-allowed' : 'pointer' }}>
                {savingOffice ? '保存中...' : '保存する'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <div style={{ fontSize: '1.2rem', color: '#999', marginBottom: '0.4rem' }}>{label}</div>
      <div style={{ fontSize: '1.5rem', color: value ? '#333' : '#bbb', fontWeight: value ? 500 : 400 }}>{value || '未設定'}</div>
    </div>
  )
}

function Field({ label, value, onChange, inputStyle, labelStyle }: { label: string; value: string; onChange: (v: string) => void; inputStyle: object; labelStyle: object }) {
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <input type="text" value={value} onChange={e => onChange(e.target.value)} style={inputStyle} />
    </div>
  )
}
