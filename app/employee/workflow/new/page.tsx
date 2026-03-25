'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import EmployeeHeader from '@/app/components/EmployeeHeader'
import { ImeInput, ImeTextarea, NativeInput, MoneyInput } from '@/app/components/ImeInput'

type Employee = { id: number; last_name?: string | null; first_name?: string | null; name?: string | null; email?: string | null; department?: string | null }
type FamilyMember = {
  id: number; relationship: string;
  last_name?: string | null; first_name?: string | null; name?: string | null;
  last_name_kana?: string | null; first_name_kana?: string | null;
  birth_date?: string | null; gender?: string | null;
  phone?: string | null; occupation?: string | null; residence?: string | null;
  annual_estimated_income?: number | null;
  social_insurance_status?: string | null; social_insurance_start_date?: string | null; social_insurance_reason?: string | null;
  tax_status?: string | null; tax_start_date?: string | null; tax_reason?: string | null;
}

const PREF_LIST = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県']
const RELATIONSHIPS = ['配偶者', '長男', '長女', '次男', '次女', '三男', '三女', '父', '母', '祖父', '祖母', '義父', '義母', '兄', '弟', '姉', '妹', 'その他']
const HOUSEHOLD_RELS = ['本人', '配偶者', '子', '父', '母', 'その他']
const SOCIAL_INS = ['扶養しない', '扶養する', '不明']
const TAX_STATUS = ['扶養しない', '扶養しない（同一生計配偶者）', '扶養する（源泉控除対象者）', '配偶者特別控除対象者', '不明']
const COMMUTE_PERIODS = ['1ヶ月', '3ヶ月', '6ヶ月']

// 全角数字→半角数字変換 + 数字以外を除去（郵便番号・電話番号用）
function normalizeNumeric(val: string): string {
  return val
    .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0))
    .replace(/[^0-9]/g, '')
}

function empName(e: Employee) { return e.last_name ? `${e.last_name}${e.first_name ?? ''}` : (e.name ?? `ID:${e.id}`) }
function familyName(f: FamilyMember) { return f.last_name ? `${f.last_name}${f.first_name ?? ''}` : (f.name ?? `ID:${f.id}`) }

const PREF_KANA: Record<string, string> = {
  '北海道':'ホッカイドウ','青森県':'アオモリケン','岩手県':'イワテケン','宮城県':'ミヤギケン',
  '秋田県':'アキタケン','山形県':'ヤマガタケン','福島県':'フクシマケン','茨城県':'イバラキケン',
  '栃木県':'トチギケン','群馬県':'グンマケン','埼玉県':'サイタマケン','千葉県':'チバケン',
  '東京都':'トウキョウト','神奈川県':'カナガワケン','新潟県':'ニイガタケン','富山県':'トヤマケン',
  '石川県':'イシカワケン','福井県':'フクイケン','山梨県':'ヤマナシケン','長野県':'ナガノケン',
  '岐阜県':'ギフケン','静岡県':'シズオカケン','愛知県':'アイチケン','三重県':'ミエケン',
  '滋賀県':'シガケン','京都府':'キョウトフ','大阪府':'オオサカフ','兵庫県':'ヒョウゴケン',
  '奈良県':'ナラケン','和歌山県':'ワカヤマケン','鳥取県':'トットリケン','島根県':'シマネケン',
  '岡山県':'オカヤマケン','広島県':'ヒロシマケン','山口県':'ヤマグチケン','徳島県':'トクシマケン',
  '香川県':'カガワケン','愛媛県':'エヒメケン','高知県':'コウチケン','福岡県':'フクオカケン',
  '佐賀県':'サガケン','長崎県':'ナガサキケン','熊本県':'クマモトケン','大分県':'オイタケン',
  '宮崎県':'ミヤザキケン','鹿児島県':'カゴシマケン','沖縄県':'オキナワケン',
}

const fetchAddressAPI = async (code: string) => {
  const c = code.replace('-', '')
  if (c.length !== 7) return null
  try {
    const r = await fetch(`https://geoapi.heartrails.com/api/json?method=searchByPostal&postal=${c}`)
    if (!r.ok) return null
    const d = await r.json()
    if (!d.response?.location?.length) return null
    const loc = d.response.location[0]
    const pref = loc.prefecture || ''
    return {
      prefecture: pref, city: loc.city || '', street: loc.town || '',
      prefectureKana: PREF_KANA[pref] || loc.prefecture_kana || '', cityKana: loc.city_kana || '', streetKana: loc.town_kana || '',
    }
  } catch { return null }
}

function toKatakana(str: string): string {
  return str.replace(/[ぁ-ん]/g, ch => String.fromCharCode(ch.charCodeAt(0) + 0x60))
}

const smInp: React.CSSProperties = { width: '100%', padding: '7px 10px', fontSize: '14px', border: '1px solid #d1d5db', borderRadius: '4px', outline: 'none', boxSizing: 'border-box', background: 'white', lineHeight: '1.5' }
const smSel: React.CSSProperties = { ...smInp, cursor: 'pointer' }

const Req = () => <span style={{ marginLeft: '5px', padding: '1px 5px', background: '#f97316', color: 'white', borderRadius: '3px', fontSize: '11px', fontWeight: 700, verticalAlign: 'middle' }}>必須</span>

function Lbl({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return <label style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '4px', fontWeight: 500 }}>{children}{required && <Req />}</label>
}
function Hint({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: '12px', color: '#9ca3af', margin: '3px 0 0' }}>{children}</p>
}
function Field({ children }: { children: React.ReactNode }) {
  return <div style={{ marginBottom: '14px' }}>{children}</div>
}
function Grid2({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>{children}</div>
}
function Grid3({ children }: { children: React.ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>{children}</div>
}
type AddrHelperProps = {
  form: Record<string, string>
  setF: (key: string, val: string) => void
  autoFill: (p1Key: string, p2Key: string, prefKey: string, cityKey: string, streetKey: string, yomiganaKey?: string) => void
}

function PostalRow({ p1Key, p2Key, prefKey, cityKey, streetKey, yomiganaKey, required, form, setF, autoFill }: AddrHelperProps & {
  p1Key: string; p2Key: string; prefKey: string; cityKey: string; streetKey: string; yomiganaKey?: string; required?: boolean
}) {
  return (
    <Field>
      <Lbl required={required}>住所（郵便番号）</Lbl>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <input type="text" inputMode="numeric" maxLength={3} value={form[p1Key] || ''}
          onChange={e => { const v = normalizeNumeric(e.target.value); setF(p1Key, v); if (v.length === 3) document.getElementById(p2Key)?.focus() }}
          style={{ ...smInp, width: '70px' }} />
        <span style={{ color: '#6b7280' }}>－</span>
        <input type="text" id={p2Key} inputMode="numeric" maxLength={4} value={form[p2Key] || ''}
          onChange={e => setF(p2Key, normalizeNumeric(e.target.value))}
          onBlur={() => autoFill(p1Key, p2Key, prefKey, cityKey, streetKey, yomiganaKey)}
          style={{ ...smInp, width: '90px' }} />
      </div>
      <Hint>例：106-0041</Hint>
    </Field>
  )
}

function PrefRow({ prefKey, required, form, setF, autoFill }: AddrHelperProps & { prefKey: string; required?: boolean }) {
  return (
    <Field>
      <Lbl required={required}>住所（都道府県）</Lbl>
      <select value={form[prefKey] || ''} onChange={e => setF(prefKey, e.target.value)} style={smSel}>
        <option value=""></option>
        {PREF_LIST.map(p => <option key={p}>{p}</option>)}
      </select>
    </Field>
  )
}

function AddressFields({ prefix, cityReq, streetReq, form, setF, autoFill }: AddrHelperProps & { prefix: string; cityReq?: boolean; streetReq?: boolean }) {
  return (
    <>
      <PostalRow p1Key={`${prefix}p1`} p2Key={`${prefix}p2`} prefKey={`${prefix}prefecture`} cityKey={`${prefix}city`} streetKey={`${prefix}street`} yomiganaKey={`${prefix}address_yomigana`} required={cityReq} form={form} setF={setF} autoFill={autoFill} />
      <PrefRow prefKey={`${prefix}prefecture`} required={cityReq} form={form} setF={setF} autoFill={autoFill} />
      <Field>
        <Lbl required={cityReq}>住所（市区町村）</Lbl>
        <ImeInput value={form[`${prefix}city`] || ''} onChange={val => setF(`${prefix}city`, val)} style={smInp} />
        <Hint>例：港区</Hint>
      </Field>
      <Field>
        <Lbl required={streetReq}>住所（丁目・番地）</Lbl>
        <ImeInput value={form[`${prefix}street`] || ''} onChange={val => setF(`${prefix}street`, val)} style={smInp} />
        <Hint>例：麻布台4-5-6</Hint>
      </Field>
      <Field>
        <Lbl>住所（建物名・部屋番号）</Lbl>
        <ImeInput value={form[`${prefix}building`] || ''} onChange={val => setF(`${prefix}building`, val)} style={smInp} />
      </Field>
      <Field>
        <Lbl>住所（ヨミガナ）</Lbl>
        <ImeInput value={form[`${prefix}address_yomigana`] || ''} onChange={val => setF(`${prefix}address_yomigana`, val)} style={smInp} placeholder="カタカナで入力" />
      </Field>
    </>
  )
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden', marginBottom: '20px' }}>
      <div style={{ background: '#f9fafb', padding: '12px 20px', fontSize: '15px', fontWeight: 700, color: '#111827', borderBottom: '1px solid #e5e7eb' }}>{title}</div>
      <div style={{ padding: '20px' }}>{children}</div>
    </div>
  )
}

function EmployeeWorkflowNewPageInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<'select' | 'form'>('select')
  const [selectedType, setSelectedType] = useState('')
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([])
  const [currentAddr, setCurrentAddr] = useState<Record<string, string>>({})
  const [form, setForm] = useState<Record<string, string>>({})
  const formRef = useRef<Record<string, string>>({})
  const [file, setFile] = useState<File | null>(null)
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null)
  const [showJumin, setShowJumin] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [resubmitId, setResubmitId] = useState<number | null>(null)
  const [resubmitReason, setResubmitReason] = useState<string | null>(null)

  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) { router.push('/login'); return }

      const { data: empData, error: empError } = await supabase
        .from('employees')
        .select('id, last_name, first_name, name, email, department')
        .eq('auth_user_id', user.id)
        .single()

      if (empError || !empData) { router.push('/login'); return }
      setEmployee(empData)

      // 差し戻し再申請: 前回データを読み込み
      const resubmitParam = searchParams?.get('resubmit')
      if (resubmitParam) {
        const { data: prevWf } = await supabase
          .from('workflow_requests')
          .select('id, type, request_data, rejection_reason')
          .eq('id', resubmitParam)
          .eq('employee_id', empData.id)
          .eq('status', '差し戻し')
          .single()
        if (prevWf) {
          setResubmitId(prevWf.id)
          setResubmitReason(prevWf.rejection_reason || null)
          setSelectedType(prevWf.type)
          // request_data → form キーに展開
          const rd = (prevWf.request_data || {}) as Record<string, string>
          const preForm: Record<string, string> = { ...rd }
          // 郵便番号を分割
          const splitPostal = (code: string | undefined, p1Key: string, p2Key: string) => {
            if (!code) return
            const c = code.replace('-', '')
            if (c.length >= 3) { preForm[p1Key] = c.slice(0, 3); preForm[p2Key] = c.slice(3) }
          }
          splitPostal(rd.current_postal_code, 'cur_p1', 'cur_p2')
          splitPostal(rd.jumin_postal_code, 'jum_p1', 'jum_p2')
          splitPostal(rd.emergency_postal_code, 'eme_p1', 'eme_p2')
          // 緊急連絡先電話番号を分割
          if (rd.emergency_phone) {
            const parts = rd.emergency_phone.split('-')
            if (parts[0]) preForm.eme_ph1 = parts[0]
            if (parts[1]) preForm.eme_ph2 = parts[1]
            if (parts[2]) preForm.eme_ph3 = parts[2]
          }
          if (rd.jumin_same === 'true') setShowJumin(false)
          else if (rd.jumin_postal_code) setShowJumin(true)
          setForm(preForm)
          setStep('form')
        }
      }

      setLoading(false)
    } catch {
      router.push('/login')
    }
  }

  useEffect(() => {
    if (!employee) return
    if (selectedType === '扶養削除' || selectedType === '扶養追加') {
      supabase.from('family_members').select('id, relationship, last_name, first_name, name, last_name_kana, first_name_kana, birth_date, gender, phone, occupation, residence, annual_estimated_income, social_insurance_status, social_insurance_start_date, social_insurance_reason, tax_status, tax_start_date, tax_reason').eq('employee_id', employee.id)
        .then(({ data }) => setFamilyMembers(data || []))
    }
    if (selectedType === '住所変更') {
      supabase.from('employee_custom_data').select('field_name, field_value').eq('employee_id', employee.id)
        .in('field_name', ['current_postal_code', 'current_prefecture', 'current_city', 'current_street', 'current_building', 'current_address_yomigana', 'household_head_name'])
        .then(({ data }) => {
          const addr: Record<string, string> = {}
          data?.forEach(d => { addr[d.field_name] = d.field_value })
          setCurrentAddr(addr)
        })
    }
  }, [employee, selectedType])

  function setF(key: string, val: string) {
    formRef.current = { ...formRef.current, [key]: val }
    setForm(p => ({ ...p, [key]: val }))
  }

  async function autoFill(p1Key: string, p2Key: string, prefKey: string, cityKey: string, streetKey: string, yomiganaKey?: string) {
    // formRefを使うことでcompositionEnd直後のstale closure問題を回避
    const p1 = formRef.current[p1Key] || ''
    const p2 = formRef.current[p2Key] || ''
    const combined = p1 + p2
    const addr = await fetchAddressAPI(combined)
    if (addr) {
      setF(prefKey, addr.prefecture)
      setF(cityKey, addr.city)
      if (!formRef.current[streetKey]) setF(streetKey, addr.street)
      if (yomiganaKey && !formRef.current[yomiganaKey]) {
        const kana = [addr.prefectureKana, addr.cityKana, addr.streetKana].filter(Boolean).map(toKatakana).join(' ')
        if (kana) setF(yomiganaKey, kana)
      }
    }
    setF(p1Key.replace('_p1', '_postal_code'), combined)
  }

  function prefillFromFamily(f: FamilyMember) {
    setF('existing_family_member_id', String(f.id))
    setF('relationship', f.relationship || '')
    setF('last_name', f.last_name || '')
    setF('first_name', f.first_name || '')
    setF('last_name_kana', f.last_name_kana || '')
    setF('first_name_kana', f.first_name_kana || '')
    setF('birth_date', f.birth_date || '')
    setF('gender', f.gender || '')
    setF('phone', f.phone || '')
    setF('occupation', f.occupation || '')
    setF('residence', f.residence || '同居')
    setF('annual_estimated_income', f.annual_estimated_income ? String(f.annual_estimated_income) : '')
    setF('social_insurance_status', f.social_insurance_status || '不明')
    setF('social_insurance_start_date', f.social_insurance_start_date || '')
    setF('social_insurance_reason', f.social_insurance_reason || '')
    setF('tax_status', f.tax_status || '扶養しない')
    setF('tax_start_date', f.tax_start_date || '')
    setF('tax_reason', f.tax_reason || '')
  }

  async function handleSubmit() {
    if (!employee) return
    if (selectedType === '扶養追加' && !form.existing_family_member_id) {
      const dup = familyMembers.find(f => f.relationship === form.relationship)
      if (dup) { alert(`同じ続柄（${form.relationship}）の家族が既に登録されています。\n既存の家族から選択するか、別の続柄を入力してください。`); return }
    }
    if (selectedType === '住所変更') {
      if (!form.changed_date) { alert('変更日を入力してください'); return }
      if (!form.current_postal_code && !(form.cur_p1 && form.cur_p2)) { alert('郵便番号を入力してください'); return }
      if (!form.cur_city) { alert('市区町村を入力してください'); return }
      if (!form.cur_street) { alert('丁目・番地を入力してください'); return }
      if (!file) { alert('現住所を確認できる書類を添付してください'); return }
    }
    if (selectedType === '通勤経路変更' && !form.changed_date) { alert('変更日を入力してください'); return }
    if (selectedType === '氏名変更') {
      if (!form.new_last_name || !form.new_first_name) { alert('新しい氏名（姓・名）を入力してください'); return }
      if (!form.new_last_name_kana || !form.new_first_name_kana) { alert('氏名のヨミガナを入力してください'); return }
      if (!file) { alert('氏名変更が確認できる書類を添付してください'); return }
    }

    setSaving(true)
    try {
      let attachmentUrl: string | null = null
      if (file) {
        const ext = file.name.split('.').pop()
        const path = `${employee.id}/${Date.now()}.${ext}`
        const { data: upData, error: upErr } = await supabase.storage.from('workflow-attachments').upload(path, file)
        if (upErr) { alert('ファイルのアップロードに失敗しました: ' + upErr.message); setSaving(false); return }
        attachmentUrl = upData.path
      }

      const requestData = { ...form }
      if (form.cur_p1 || form.cur_p2) requestData.current_postal_code = (form.cur_p1 || '') + (form.cur_p2 || '')
      if (form.jum_p1 || form.jum_p2) requestData.jumin_postal_code = (form.jum_p1 || '') + (form.jum_p2 || '')
      if (form.eme_p1 || form.eme_p2) requestData.emergency_postal_code = (form.eme_p1 || '') + (form.eme_p2 || '')
      if (form.eme_ph1 || form.eme_ph2 || form.eme_ph3) requestData.emergency_phone = [form.eme_ph1, form.eme_ph2, form.eme_ph3].filter(Boolean).join('-')
      // 現住所: 内部キー(cur_*)→承認ルートが読むキー(current_*)にマッピング
      requestData.current_prefecture = form.cur_prefecture || ''
      requestData.current_city       = form.cur_city       || ''
      requestData.current_street     = form.cur_street     || ''
      requestData.current_building   = form.cur_building   || ''

      if (selectedType === '住所変更' && !showJumin) {
        requestData.jumin_postal_code = requestData.current_postal_code || ''
        requestData.jumin_prefecture  = form.cur_prefecture  || ''
        requestData.jumin_city        = form.cur_city        || ''
        requestData.jumin_street      = form.cur_street      || ''
        requestData.jumin_building    = form.cur_building    || ''
        requestData.jumin_same        = 'true'
      }

      const { error } = await supabase.from('workflow_requests').insert({
        type:           selectedType,
        employee_id:    employee.id,
        employee_name:  empName(employee),
        status:         resubmitId ? '再申請中' : '申請中',
        request_data:   requestData,
        attachment_url: attachmentUrl,
      })
      if (error) { alert('申請の保存に失敗しました: ' + error.message); setSaving(false); return }

      // 差し戻し元を削除（一覧を1件に統一）
      if (resubmitId) {
        await supabase.from('workflow_requests').delete().eq('id', resubmitId)
      }

      alert(resubmitId ? '再申請を提出しました' : '申請を提出しました')
      router.push('/employee/workflow')
    } catch (e) { console.error(e); alert('エラーが発生しました') }
    finally { setSaving(false) }
  }

  const TYPES = [
    { type: '住所変更',    icon: '🏠', desc: '現住所・住民票住所・通勤経路の変更' },
    { type: '扶養追加',    icon: '👨‍👩‍👧', desc: '扶養家族の追加登録' },
    { type: '扶養削除',    icon: '👤', desc: '扶養家族の削除' },
    { type: '氏名変更',    icon: '✍️', desc: '氏名・ヨミガナの変更' },
    { type: '通勤経路変更', icon: '🚃', desc: '通勤経路・交通費の変更' },
  ]

  // PostalRow / PrefRow / AddressFields はコンポーネント外に定義（再マウント防止）

  if (loading) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa' }}>
      <EmployeeHeader backHref="/employee/workflow" backLabel="← 申請一覧に戻る" />

      <div style={{ padding: '3rem' }}>

        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <h2 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#333', margin: 0 }}>新規申請</h2>
          {employee && (
            <p style={{ fontSize: '1.4rem', color: '#666', marginTop: '0.5rem', marginBottom: 0 }}>
              申請者: <strong>{empName(employee)}</strong>
            </p>
          )}
        </div>

        {/* タイプ選択 */}
        {step === 'select' && (
          <div style={{ background: 'white', borderRadius: '2rem', padding: '2.5rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#333', marginBottom: '1.5rem' }}>申請タイプを選択</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.5rem' }}>
              {TYPES.map(t => (
                <button key={t.type}
                  onClick={() => { setSelectedType(t.type); setStep('form'); setForm({}); setFile(null); setShowJumin(false) }}
                  style={{ padding: '2rem', background: 'linear-gradient(135deg, #f8f9ff 0%, #f0f0ff 100%)', border: '2px solid #c7d2fe', borderRadius: '1.5rem', cursor: 'pointer', textAlign: 'left', transition: 'all 0.2s' }}
                >
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.8rem' }}>{t.icon}</div>
                  <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#333', marginBottom: '0.4rem' }}>{t.type}</div>
                  <div style={{ fontSize: '1.2rem', color: '#666' }}>{t.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* フォーム */}
        {step === 'form' && selectedType && (
          <>
            {/* 差し戻し理由バナー */}
            {resubmitReason && (
              <div style={{ background: '#fff5f5', border: '2px solid #fca5a5', borderRadius: '1.5rem', padding: '2rem 2.5rem', marginBottom: '2rem' }}>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#dc2626', marginBottom: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  🔄 差し戻し理由（修正してから再申請してください）
                </div>
                <div style={{ fontSize: '1.5rem', color: '#333', lineHeight: 1.7, background: 'white', border: '1px solid #fca5a5', borderRadius: '0.8rem', padding: '1.2rem 1.5rem' }}>
                  {resubmitReason}
                </div>
              </div>
            )}

            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', borderRadius: '1.5rem 1.5rem 0 0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span style={{ fontSize: '2rem' }}>{TYPES.find(t => t.type === selectedType)?.icon}</span>
              <span style={{ fontSize: '1.8rem', fontWeight: 700, color: 'white' }}>{selectedType}申請フォーム</span>
              <button onClick={() => setStep('select')} style={{ marginLeft: 'auto', padding: '0.6rem 1.5rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '0.8rem', fontSize: '1.3rem', cursor: 'pointer' }}>← タイプを変更</button>
            </div>
            <div style={{ background: 'white', padding: '2.5rem 3rem', borderRadius: '0 0 2rem 2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>

              {/* ══ 住所変更 ══ */}
              {selectedType === '住所変更' && (
                <div>
                  <div style={{ marginBottom: '20px' }}>
                    <Lbl required>変更日</Lbl>
                    <input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={{ ...smInp, width: '200px' }} />
                  </div>

                  <SectionCard title="新しい住所">
                    {(currentAddr.current_prefecture || currentAddr.current_city) && (
                      <div style={{ background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: '6px', padding: '12px 16px', marginBottom: '14px', fontSize: '13px', color: '#374151', lineHeight: 1.8 }}>
                        <div style={{ fontSize: '12px', color: '#9ca3af', fontWeight: 600, marginBottom: '4px' }}>変更前の住所</div>
                        {currentAddr.current_postal_code && <div>〒{currentAddr.current_postal_code.slice(0,3)}-{currentAddr.current_postal_code.slice(3)}</div>}
                        <div>{currentAddr.current_prefecture} {currentAddr.current_city} {currentAddr.current_street} {currentAddr.current_building}</div>
                      </div>
                    )}
                    {(currentAddr.current_prefecture || currentAddr.current_city) && (
                      <button type="button" onClick={() => {
                        if (currentAddr.current_postal_code) {
                          setF('cur_p1', currentAddr.current_postal_code.slice(0,3))
                          setF('cur_p2', currentAddr.current_postal_code.slice(3))
                        }
                        setF('cur_prefecture', currentAddr.current_prefecture || '')
                        setF('cur_city', currentAddr.current_city || '')
                        setF('cur_street', currentAddr.current_street || '')
                        setF('cur_building', currentAddr.current_building || '')
                        setF('cur_address_yomigana', currentAddr.current_address_yomigana || '')
                      }} style={{ color: '#3b82f6', background: 'none', border: 'none', fontSize: '13px', cursor: 'pointer', padding: '0 0 12px', textDecoration: 'underline' }}>
                        ⇄ 変更前の住所をコピーする
                      </button>
                    )}
                    <AddressFields prefix="cur_" cityReq streetReq form={form} setF={setF} autoFill={autoFill} />
                    <Field>
                      <Lbl>世帯主の氏名</Lbl>
                      <ImeInput value={form.household_head_name || ''} onChange={val => setF('household_head_name', val)} style={smInp} placeholder="世帯主の氏名を入力してください。" />
                    </Field>
                    <Field>
                      <Lbl>世帯主の続柄</Lbl>
                      <select value={form.household_head_relationship || ''} onChange={e => setF('household_head_relationship', e.target.value)} style={{ ...smSel, width: '160px' }}>
                        <option value=""></option>
                        {HOUSEHOLD_RELS.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </Field>
                    <Field>
                      <Lbl required>現住所を確認できる書類</Lbl>
                      <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => {
                        const f = e.target.files?.[0] || null
                        setFile(f)
                        if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl)
                        setFilePreviewUrl(f ? URL.createObjectURL(f) : null)
                      }} style={{ display: 'none' }} />
                      <button type="button" onClick={() => fileRef.current?.click()}
                        style={{ padding: '7px 16px', border: '1px solid #d1d5db', borderRadius: '4px', background: 'white', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        📁 {file ? file.name : 'ファイルを選択...'}
                      </button>
                      {file && filePreviewUrl && (
                        <div style={{ marginTop: '8px' }}>
                          {file.type.startsWith('image/') ? (
                            <img src={filePreviewUrl} alt="プレビュー" style={{ maxWidth: '300px', maxHeight: '200px', borderRadius: '6px', border: '1px solid #e5e7eb', objectFit: 'contain', display: 'block' }} />
                          ) : (
                            <embed src={filePreviewUrl} type="application/pdf" style={{ width: '100%', maxWidth: '500px', height: '360px', border: '1px solid #e5e7eb', borderRadius: '6px', display: 'block' }} />
                          )}
                          <button type="button" onClick={() => { setFile(null); if (filePreviewUrl) { URL.revokeObjectURL(filePreviewUrl); setFilePreviewUrl(null) } }} style={{ marginTop: '6px', fontSize: '12px', color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>削除</button>
                        </div>
                      )}
                      <Hint>PDF・JPG・PNG 対応</Hint>
                    </Field>
                  </SectionCard>

                  <SectionCard title="新しい住民票住所">
                    {!showJumin ? (
                      <button type="button" onClick={() => setShowJumin(true)}
                        style={{ padding: '8px 20px', border: '1px solid #3b82f6', borderRadius: '4px', background: 'white', color: '#3b82f6', fontSize: '14px', cursor: 'pointer', fontWeight: 600 }}>
                        ＋ 住民票住所を入力する
                      </button>
                    ) : (
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                          <button type="button" onClick={() => {
                            setF('jum_p1', form.cur_p1 || '')
                            setF('jum_p2', form.cur_p2 || '')
                            setF('jumin_prefecture', form.cur_prefecture || '')
                            setF('jumin_city', form.cur_city || '')
                            setF('jumin_street', form.cur_street || '')
                            setF('jumin_building', form.cur_building || '')
                            setF('jumin_address_yomigana', form.cur_address_yomigana || '')
                          }} style={{ color: '#3b82f6', background: 'none', border: 'none', fontSize: '13px', cursor: 'pointer', textDecoration: 'underline' }}>
                            ⇄ 現住所をコピーする
                          </button>
                          <button type="button" onClick={() => setShowJumin(false)} style={{ color: '#6b7280', background: 'none', border: 'none', fontSize: '13px', cursor: 'pointer' }}>× 閉じる</button>
                        </div>
                        <PostalRow p1Key="jum_p1" p2Key="jum_p2" prefKey="jumin_prefecture" cityKey="jumin_city" streetKey="jumin_street" yomiganaKey="jumin_address_yomigana" form={form} setF={setF} autoFill={autoFill} />
                        <PrefRow prefKey="jumin_prefecture" form={form} setF={setF} autoFill={autoFill} />
                        <Field><Lbl>住所（市区町村）</Lbl><ImeInput value={form.jumin_city || ''} onChange={val => setF('jumin_city', val)} style={smInp} /></Field>
                        <Field><Lbl>住所（丁目・番地）</Lbl><ImeInput value={form.jumin_street || ''} onChange={val => setF('jumin_street', val)} style={smInp} /></Field>
                        <Field><Lbl>住所（建物名・部屋番号）</Lbl><ImeInput value={form.jumin_building || ''} onChange={val => setF('jumin_building', val)} style={smInp} /></Field>
                        <Field><Lbl>住所（ヨミガナ）</Lbl><ImeInput value={form.jumin_address_yomigana || ''} onChange={val => setF('jumin_address_yomigana', val)} style={smInp} placeholder="カタカナで入力" /></Field>
                      </div>
                    )}
                  </SectionCard>

                  <SectionCard title="通勤手当">
                    <p style={{ fontSize: '13px', color: '#6b7280', marginTop: 0, marginBottom: '16px' }}>
                      住所変更に伴う通勤経路・交通費の変更がある場合は入力してください。
                    </p>
                    <Field>
                      <Lbl>通勤経路</Lbl>
                      <ImeTextarea value={form.commute_route || ''} onChange={val => setF('commute_route', val)} rows={4}
                        style={{ ...smInp, resize: 'vertical', fontFamily: 'inherit' }} />
                    </Field>
                    <div style={{ marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: '#374151' }}>通勤手当1</div>
                    <Grid3>
                      <Field><Lbl>定期券代</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute1_fee || ''} onChange={val => setF('commute1_fee', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                      <Field><Lbl>期間</Lbl><select value={form.commute1_period || ''} onChange={e => setF('commute1_period', e.target.value)} style={smSel}><option value=""></option>{COMMUTE_PERIODS.map(p => <option key={p}>{p}</option>)}</select></Field>
                      <Field><Lbl>片道運賃</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute1_oneway || ''} onChange={val => setF('commute1_oneway', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                    </Grid3>
                    <div style={{ marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: '#374151', marginTop: '8px' }}>通勤手当2</div>
                    <Grid3>
                      <Field><Lbl>定期券代</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute2_fee || ''} onChange={val => setF('commute2_fee', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                      <Field><Lbl>期間</Lbl><select value={form.commute2_period || ''} onChange={e => setF('commute2_period', e.target.value)} style={smSel}><option value=""></option>{COMMUTE_PERIODS.map(p => <option key={p}>{p}</option>)}</select></Field>
                      <Field><Lbl>片道運賃</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute2_oneway || ''} onChange={val => setF('commute2_oneway', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                    </Grid3>
                  </SectionCard>

                  <SectionCard title="新しい緊急連絡先">
                    <Grid2>
                      <Field><Lbl>緊急連絡先の姓</Lbl><ImeInput value={form.emergency_last_name || ''} onChange={val => setF('emergency_last_name', val)} style={smInp} /></Field>
                      <Field><Lbl>緊急連絡先の名</Lbl><ImeInput value={form.emergency_first_name || ''} onChange={val => setF('emergency_first_name', val)} style={smInp} /></Field>
                      <Field><Lbl>緊急連絡先の姓（ヨミガナ）</Lbl><ImeInput value={form.emergency_last_name_kana || ''} onChange={val => setF('emergency_last_name_kana', val)} style={smInp} placeholder="カタカナ" /></Field>
                      <Field><Lbl>緊急連絡先の名（ヨミガナ）</Lbl><ImeInput value={form.emergency_first_name_kana || ''} onChange={val => setF('emergency_first_name_kana', val)} style={smInp} placeholder="カタカナ" /></Field>
                    </Grid2>
                    <Field>
                      <Lbl>緊急連絡先の続柄</Lbl>
                      <ImeInput value={form.emergency_relationship || ''} onChange={val => setF('emergency_relationship', val)} style={{ ...smInp, width: '200px' }} />
                    </Field>
                    <Field>
                      <Lbl>緊急連絡先の電話番号</Lbl>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <input type="text" inputMode="numeric" maxLength={4} value={form.eme_ph1 || ''} onChange={e => setF('eme_ph1', normalizeNumeric(e.target.value))} style={{ ...smInp, width: '70px' }} />
                        <span style={{ color: '#6b7280' }}>－</span>
                        <input type="text" inputMode="numeric" maxLength={4} value={form.eme_ph2 || ''} onChange={e => setF('eme_ph2', normalizeNumeric(e.target.value))} style={{ ...smInp, width: '80px' }} />
                        <span style={{ color: '#6b7280' }}>－</span>
                        <input type="text" inputMode="numeric" maxLength={4} value={form.eme_ph3 || ''} onChange={e => setF('eme_ph3', normalizeNumeric(e.target.value))} style={{ ...smInp, width: '80px' }} />
                      </div>
                    </Field>
                    <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: '14px', marginTop: '6px' }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#374151', marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
                        <span>緊急連絡先の住所</span>
                        <button type="button" onClick={() => {
                          setF('eme_p1', form.cur_p1 || '')
                          setF('eme_p2', form.cur_p2 || '')
                          setF('emergency_prefecture', form.cur_prefecture || '')
                          setF('emergency_city', form.cur_city || '')
                          setF('emergency_street', form.cur_street || '')
                          setF('emergency_building', form.cur_building || '')
                          setF('emergency_address_yomigana', form.cur_address_yomigana || '')
                        }} style={{ color: '#3b82f6', background: 'none', border: 'none', fontSize: '12px', cursor: 'pointer', textDecoration: 'underline' }}>
                          ⊕ 現住所をコピーする
                        </button>
                      </div>
                      <PostalRow p1Key="eme_p1" p2Key="eme_p2" prefKey="emergency_prefecture" cityKey="emergency_city" streetKey="emergency_street" yomiganaKey="emergency_address_yomigana" form={form} setF={setF} autoFill={autoFill} />
                      <PrefRow prefKey="emergency_prefecture" form={form} setF={setF} autoFill={autoFill} />
                      <Field><Lbl>住所（市区町村）</Lbl><ImeInput value={form.emergency_city || ''} onChange={val => setF('emergency_city', val)} style={smInp} /></Field>
                      <Field><Lbl>住所（丁目・番地）</Lbl><ImeInput value={form.emergency_street || ''} onChange={val => setF('emergency_street', val)} style={smInp} /></Field>
                      <Field><Lbl>住所（建物名・部屋番号）</Lbl><ImeInput value={form.emergency_building || ''} onChange={val => setF('emergency_building', val)} style={smInp} /></Field>
                      <Field><Lbl>住所（ヨミガナ）</Lbl><ImeInput value={form.emergency_address_yomigana || ''} onChange={val => setF('emergency_address_yomigana', val)} style={smInp} placeholder="カタカナで入力" /></Field>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* ══ 扶養追加 ══ */}
              {selectedType === '扶養追加' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  {/* 既存の家族から選択 */}
                  {familyMembers.length > 0 && (
                    <SectionCard title="既存の家族から選択（任意）">
                      <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '12px' }}>登録済みの家族を選択すると情報が自動入力されます。新規の方は選択不要です。</p>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', background: !form.existing_family_member_id ? '#f0f0ff' : '#f9fafb', border: `2px solid ${!form.existing_family_member_id ? '#667eea' : '#e5e7eb'}`, borderRadius: '8px', cursor: 'pointer' }}>
                          <input type="radio" name="existingFam" checked={!form.existing_family_member_id} onChange={() => { setF('existing_family_member_id', ''); setF('relationship', ''); setF('last_name', ''); setF('first_name', '') }} style={{ accentColor: '#667eea' }} />
                          <span style={{ fontSize: '14px', fontWeight: 600, color: '#333' }}>新規入力</span>
                        </label>
                        {familyMembers.map(f => (
                          <label key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', background: form.existing_family_member_id === String(f.id) ? '#f0f0ff' : '#f9fafb', border: `2px solid ${form.existing_family_member_id === String(f.id) ? '#667eea' : '#e5e7eb'}`, borderRadius: '8px', cursor: 'pointer' }}>
                            <input type="radio" name="existingFam" checked={form.existing_family_member_id === String(f.id)} onChange={() => prefillFromFamily(f)} style={{ accentColor: '#667eea' }} />
                            <div>
                              <div style={{ fontSize: '14px', fontWeight: 600, color: '#333' }}>{familyName(f)}</div>
                              <div style={{ fontSize: '12px', color: '#666' }}>{f.relationship}</div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </SectionCard>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>続柄 <span style={{ color: '#ef4444' }}>*</span></label>
                      <select value={form.relationship || ''} onChange={e => setF('relationship', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }}>
                        <option value="">選択してください</option>
                        {RELATIONSHIPS.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                    {[['姓', 'last_name', true], ['名', 'first_name', true], ['姓（ヨミガナ）', 'last_name_kana', false], ['名（ヨミガナ）', 'first_name_kana', false]].map(([lbl, key, req]) => (
                      <div key={String(key)}>
                        <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>{String(lbl)}{req && <span style={{ color: '#ef4444' }}> *</span>}</label>
                        <ImeInput value={form[String(key)] || ''} onChange={val => setF(String(key), val)}
                          style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
                      </div>
                    ))}
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>生年月日</label>
                      <input type="date" value={form.birth_date || ''} onChange={e => setF('birth_date', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>性別</label>
                      <select value={form.gender || ''} onChange={e => setF('gender', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }}>
                        <option value="">選択</option><option>男</option><option>女</option><option>その他</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>電話番号</label>
                      <input type="text" inputMode="numeric" value={form.phone || ''} onChange={e => setF('phone', normalizeNumeric(e.target.value))} style={smInp} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>職業</label>
                      <ImeInput value={form.occupation || ''} onChange={val => setF('occupation', val)} style={smInp} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>同居・別居</label>
                      <select value={form.residence || '同居'} onChange={e => setF('residence', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }}>
                        <option>同居</option><option>別居</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>年収見込み（円）</label>
                      <MoneyInput value={form.annual_estimated_income || ''} onChange={val => setF('annual_estimated_income', val)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>社会保険の扶養状況</label>
                      <select value={form.social_insurance_status || '不明'} onChange={e => setF('social_insurance_status', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }}>
                        {SOCIAL_INS.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>社会保険の被扶養者になった日</label>
                      <input type="date" value={form.social_insurance_start_date || ''} onChange={e => setF('social_insurance_start_date', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>社会保険の扶養に追加された理由</label>
                      <ImeInput value={form.social_insurance_reason || ''} onChange={val => setF('social_insurance_reason', val)} style={smInp} placeholder="例：結婚のため" />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>税法上の扶養状況</label>
                      <select value={form.tax_status || '扶養しない'} onChange={e => setF('tax_status', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }}>
                        {TAX_STATUS.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>税法上の被扶養者になった日</label>
                      <input type="date" value={form.tax_start_date || ''} onChange={e => setF('tax_start_date', e.target.value)}
                        style={{ width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>税法上の扶養に追加された理由</label>
                      <ImeInput value={form.tax_reason || ''} onChange={val => setF('tax_reason', val)} style={smInp} placeholder="例：結婚のため" />
                    </div>
                  </div>
                </div>
              )}

              {/* ══ 扶養削除 ══ */}
              {selectedType === '扶養削除' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  {familyMembers.length === 0 ? (
                    <div style={{ padding: '2rem', background: '#fff7ed', borderRadius: '1rem', color: '#92400e', fontSize: '1.4rem' }}>
                      ⚠️ 扶養家族が登録されていません
                    </div>
                  ) : (
                    <div>
                      <label style={{ display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }}>削除する扶養家族 <span style={{ color: '#ef4444' }}>*</span></label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                        {familyMembers.map(f => (
                          <label key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', padding: '1.2rem 1.5rem', background: form.family_member_id === String(f.id) ? '#f0f0ff' : '#f9fafb', border: `2px solid ${form.family_member_id === String(f.id) ? '#667eea' : '#e5e7eb'}`, borderRadius: '1rem', cursor: 'pointer' }}>
                            <input type="radio" name="family" value={f.id} checked={form.family_member_id === String(f.id)} onChange={() => { setF('family_member_id', String(f.id)); setF('family_member_name', familyName(f)) }}
                              style={{ width: '1.8rem', height: '1.8rem', accentColor: '#667eea' }} />
                            <div>
                              <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>{familyName(f)}</div>
                              <div style={{ fontSize: '1.2rem', color: '#666' }}>{f.relationship}</div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  {/* 社会保険 */}
                  <SectionCard title="社会保険の扶養">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <Field>
                        <Lbl>社会保険の扶養から外れた日</Lbl>
                        <input type="date" value={form.social_insurance_end_date || ''} onChange={e => setF('social_insurance_end_date', e.target.value)} style={smInp} />
                      </Field>
                      <Field>
                        <Lbl>社会保険の扶養を外れた理由</Lbl>
                        <ImeInput value={form.social_insurance_deletion_reason || ''} onChange={val => setF('social_insurance_deletion_reason', val)} placeholder="例：就職により扶養対象外となった" style={smInp} />
                      </Field>
                    </div>
                  </SectionCard>
                  {/* 税法上 */}
                  <SectionCard title="税法上の扶養">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <Field>
                        <Lbl>税法上の扶養から外れた日</Lbl>
                        <input type="date" value={form.tax_end_date || ''} onChange={e => setF('tax_end_date', e.target.value)} style={smInp} />
                      </Field>
                      <Field>
                        <Lbl>税法上の扶養を外れた理由</Lbl>
                        <ImeInput value={form.tax_deletion_reason || ''} onChange={val => setF('tax_deletion_reason', val)} placeholder="例：就職により扶養対象外となった" style={smInp} />
                      </Field>
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* ══ 氏名変更 ══ */}
              {selectedType === '氏名変更' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  {employee && (
                    <div style={{ background: '#f9fafb', borderRadius: '1rem', padding: '1.5rem 2rem', fontSize: '1.4rem', color: '#555' }}>
                      現在の氏名: <strong>{empName(employee)}</strong>
                    </div>
                  )}
                  <SectionCard title="新しい氏名">
                    <Grid2>
                      {([['新しい姓', 'new_last_name', true], ['新しい名', 'new_first_name', true], ['姓ヨミガナ（新）', 'new_last_name_kana', true], ['名ヨミガナ（新）', 'new_first_name_kana', true]] as [string,string,boolean][]).map(([lbl, key, req]) => (
                        <Field key={key}>
                          <Lbl required={req}>{lbl}</Lbl>
                          <ImeInput value={form[key] || ''} onChange={val => setF(key, val)} style={smInp} />
                        </Field>
                      ))}
                    </Grid2>
                    <Field>
                      <Lbl required>変更日</Lbl>
                      <input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={{ ...smInp, width: '200px' }} />
                    </Field>
                    <Field>
                      <Lbl required>変更理由</Lbl>
                      <ImeInput value={form.name_change_reason || ''} onChange={val => setF('name_change_reason', val)} placeholder="例：婚姻のため" style={smInp} />
                    </Field>
                  </SectionCard>
                  <SectionCard title="ビジネスネーム">
                    <Field>
                      <Lbl required>ビジネスネームの使用</Lbl>
                      <div style={{ display: 'flex', gap: '2rem', marginTop: '4px' }}>
                        {['使用する', '使用しない'].map(v => (
                          <label key={v} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', cursor: 'pointer' }}>
                            <input type="radio" name="businessNameEnabled" checked={(form.business_name_enabled || '使用しない') === v} onChange={() => setF('business_name_enabled', v)} style={{ accentColor: '#667eea' }} />
                            {v}
                          </label>
                        ))}
                      </div>
                    </Field>
                    {form.business_name_enabled === '使用する' && (
                      <>
                        <Grid2>
                          <Field>
                            <Lbl>ビジネスネーム（姓）</Lbl>
                            <ImeInput value={form.business_last_name || ''} onChange={val => setF('business_last_name', val)} placeholder="例：鈴木" style={smInp} />
                          </Field>
                          <Field>
                            <Lbl>ビジネスネーム（名）</Lbl>
                            <ImeInput value={form.business_first_name || ''} onChange={val => setF('business_first_name', val)} placeholder="例：花子" style={smInp} />
                          </Field>
                        </Grid2>
                        <Grid2>
                          <Field>
                            <Lbl>ビジネスネーム（姓）ヨミガナ</Lbl>
                            <ImeInput value={form.business_last_name_kana || ''} onChange={val => setF('business_last_name_kana', val)} placeholder="例：スズキ" style={smInp} />
                          </Field>
                          <Field>
                            <Lbl>ビジネスネーム（名）ヨミガナ</Lbl>
                            <ImeInput value={form.business_first_name_kana || ''} onChange={val => setF('business_first_name_kana', val)} placeholder="例：ハナコ" style={smInp} />
                          </Field>
                        </Grid2>
                      </>
                    )}
                  </SectionCard>
                  <SectionCard title="氏名変更確認書類（必須）">
                    <Field>
                      <Lbl required>戸籍謄本・婚姻届受理証明書など</Lbl>
                      <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => {
                        const f = e.target.files?.[0] || null
                        setFile(f)
                        if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl)
                        setFilePreviewUrl(f ? URL.createObjectURL(f) : null)
                      }} style={{ display: 'none' }} />
                      <button type="button" onClick={() => fileRef.current?.click()}
                        style={{ padding: '8px 18px', border: `2px solid ${file ? '#10b981' : '#667eea'}`, borderRadius: '6px', background: file ? '#f0fdf4' : '#f8f9ff', fontSize: '13px', cursor: 'pointer', color: file ? '#065f46' : '#667eea', fontWeight: 600 }}>
                        📁 {file ? file.name : 'ファイルを選択（必須）'}
                      </button>
                      {file && filePreviewUrl && (
                        <div style={{ marginTop: '12px' }}>
                          {file.type.startsWith('image/') ? (
                            <img src={filePreviewUrl} alt="プレビュー" style={{ maxWidth: '400px', maxHeight: '300px', borderRadius: '8px', border: '1px solid #e5e7eb', objectFit: 'contain', display: 'block' }} />
                          ) : (
                            <embed src={filePreviewUrl} type="application/pdf" style={{ width: '100%', maxWidth: '600px', height: '420px', border: '1px solid #e5e7eb', borderRadius: '8px', display: 'block' }} />
                          )}
                          <button type="button" onClick={() => { setFile(null); if (filePreviewUrl) { URL.revokeObjectURL(filePreviewUrl); setFilePreviewUrl(null) } }} style={{ marginTop: '6px', fontSize: '12px', color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>× 削除</button>
                        </div>
                      )}
                    </Field>
                  </SectionCard>
                </div>
              )}

              {/* ══ 通勤経路変更 ══ */}
              {selectedType === '通勤経路変更' && (
                <div>
                  <SectionCard title="通勤手当">
                    <p style={{ fontSize: '13px', color: '#6b7280', marginTop: 0, marginBottom: '16px' }}>
                      自宅から職場までの通勤定期券代を入力してください。
                    </p>
                    <Field>
                      <Lbl>通勤経路</Lbl>
                      <ImeTextarea value={form.commute_route || ''} onChange={val => setF('commute_route', val)} rows={4}
                        style={{ ...smInp, resize: 'vertical', fontFamily: 'inherit' }} />
                      <div style={{ fontSize: '12px', color: '#9ca3af', marginTop: '4px', lineHeight: 1.8 }}>
                        例：<br />
                        経路1／東京メトロ南北線　四ツ谷駅〜六本木一丁目駅<br />
                        経路2／都営バス　四谷二丁目〜四谷駅前
                      </div>
                    </Field>
                    <div style={{ marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: '#374151' }}>通勤手当1</div>
                    <Grid3>
                      <Field><Lbl>定期券代</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute1_fee || ''} onChange={val => setF('commute1_fee', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                      <Field><Lbl>期間</Lbl><select value={form.commute1_period || ''} onChange={e => setF('commute1_period', e.target.value)} style={smSel}><option value=""></option>{COMMUTE_PERIODS.map(p => <option key={p}>{p}</option>)}</select></Field>
                      <Field><Lbl>片道運賃</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute1_oneway || ''} onChange={val => setF('commute1_oneway', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                    </Grid3>
                    <div style={{ marginBottom: '8px', fontSize: '13px', fontWeight: 600, color: '#374151', marginTop: '8px' }}>通勤手当2</div>
                    <Grid3>
                      <Field><Lbl>定期券代</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute2_fee || ''} onChange={val => setF('commute2_fee', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                      <Field><Lbl>期間</Lbl><select value={form.commute2_period || ''} onChange={e => setF('commute2_period', e.target.value)} style={smSel}><option value=""></option>{COMMUTE_PERIODS.map(p => <option key={p}>{p}</option>)}</select></Field>
                      <Field><Lbl>片道運賃</Lbl><div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MoneyInput value={form.commute2_oneway || ''} onChange={val => setF('commute2_oneway', val)} style={{ ...smInp, flex: 1 }} /><span style={{ fontSize: '13px', color: '#374151', whiteSpace: 'nowrap' }}>円</span></div></Field>
                    </Grid3>
                  </SectionCard>
                  <div style={{ marginTop: '8px' }}>
                    <Lbl required>変更日</Lbl>
                    <input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={{ ...smInp, width: '200px' }} />
                  </div>
                </div>
              )}

            </div>
          </>
        )}

        {/* 送信ボタン */}
        {step === 'form' && (
          <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end' }}>
            <button onClick={() => resubmitId ? router.push('/employee/workflow') : setStep('select')} style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
            <button onClick={handleSubmit} disabled={saving}
              style={{ padding: '1.2rem 3.5rem', background: saving ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer', boxShadow: saving ? 'none' : '0 4px 15px rgba(102,126,234,0.4)' }}>
              {saving ? '⏳ 申請中...' : resubmitId ? '→ 修正して再申請する' : '→ 申請を提出する'}
            </button>
          </div>
        )}

      </div>
    </div>
  )
}

export default function EmployeeWorkflowNewPage() {
  return (
    <Suspense fallback={<div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>読み込み中...</div>}>
      <EmployeeWorkflowNewPageInner />
    </Suspense>
  )
}
