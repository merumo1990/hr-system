'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  options?: string
  required: boolean
  order_index: number
  employee_editable: boolean
  helper_text?: string
  category_id?: number
}

interface FormCategory {
  id: number
  category_name: string
  category_label: string
  order_index: number
}

const parseOptions = (options?: string): string[] => {
  if (!options) return []
  try { return JSON.parse(options) } catch { return options.split(',').map(s => s.trim()).filter(Boolean) }
}

const FIXED_FIELDS = ['last_name', 'first_name', 'name', 'email', 'department', 'department_code', 'position', 'employment_type', 'location', 'status', 'join_date']

// ===== 郵便番号API =====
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
  '佐賀県':'サガケン','長崎県':'ナガサキケン','熊本県':'クマモトケン','大分県':'オオイタケン',
  '宮崎県':'ミヤザキケン','鹿児島県':'カゴシマケン','沖縄県':'オキナワケン',
}
const toKatakana = (str: string): string =>
  str.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))

const fetchAddress = async (postalCode: string): Promise<{ pref: string; city: string; town: string; prefKana: string; cityKana: string; townKana: string } | null> => {
  const code = postalCode.replace('-', '')
  if (code.length !== 7) return null
  try {
    const res = await fetch(`https://geoapi.heartrails.com/api/json?method=searchByPostal&postal=${code}`)
    if (!res.ok) return null
    const data = await res.json()
    if (!data.response?.location || data.response.location.length === 0) return null
    const r = data.response.location[0]
    return {
      pref: r.prefecture || '',
      city: r.city || '',
      town: r.town || '',
      prefKana: PREF_KANA[r.prefecture] || '',
      cityKana: toKatakana(r.city_kana || ''),
      townKana: toKatakana(r.town_kana || ''),
    }
  } catch { return null }
}

// ===== 銀行API =====
const fetchBankName = async (bankCode: string): Promise<string> => {
  if (bankCode.length !== 4) return ''
  try {
    const res = await fetch(`https://bank.teraren.com/banks/${bankCode}.json`)
    if (!res.ok) return ''
    const data = await res.json()
    return data.name || ''
  } catch { return '' }
}

const fetchBranchName = async (bankCode: string, branchCode: string): Promise<string> => {
  if (bankCode.length !== 4 || branchCode.length !== 3) return ''
  try {
    const res = await fetch(`https://bank.teraren.com/banks/${bankCode}/branches/${branchCode}.json`)
    if (!res.ok) return ''
    const data = await res.json()
    return data.name || ''
  } catch { return '' }
}

const resolveAddressField = (fieldName: string, addr: { pref: string; city: string; town: string; prefKana: string; cityKana: string; townKana: string }): string | null => {
  const n = fieldName.toLowerCase()
  if (n.includes('postal') || n.includes('zip')) return null
  if (n.includes('kana')) return addr.prefKana + addr.cityKana + addr.townKana
  if (n.includes('prefectur') || n.includes('pref')) return addr.pref
  if (n.includes('municipalit') || n.includes('city')) return addr.city
  if (n.includes('street') && !n.includes('mansion') && !n.includes('building') && !n.includes('document') && !n.includes('confirm')) return addr.town
  return null
}

export default function InvitePage() {
  const params = useParams()
  const router = useRouter()
  const token = params.token as string

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [invitation, setInvitation] = useState<any>(null)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [editableFields, setEditableFields] = useState<FormField[]>([])
  const [bankLookupStatus, setBankLookupStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({})
  const [postalLookupStatus, setPostalLookupStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({})
  const [fileObjects, setFileObjects] = useState<Record<string, File>>({})
  const [filePreviews, setFilePreviews] = useState<Record<string, string>>({})
  const [formData, setFormData] = useState<Record<string, any>>({
    last_name: '', first_name: '', employee_id: '',
    birth_date: '', phone: '', address: '',
    password: '', password_confirm: '',
  })

  useEffect(() => { fetchAll() }, [token])

  const fetchAll = async () => {
    try {
      const [invRes, fieldRes, catRes] = await Promise.all([
        supabase.from('employee_invitations').select('*').eq('token', token).eq('status', 'pending').single(),
        supabase.from('form_fields').select('*').eq('is_active', true).eq('employee_editable', true).order('order_index'),
        supabase.from('form_categories').select('*').eq('is_active', true).order('order_index'),
      ])
      if (invRes.error || !invRes.data) { setError('招待が見つからないか、既に使用されています'); setLoading(false); return }
      if (new Date(invRes.data.expires_at) < new Date()) { setError('この招待リンクは有効期限切れです'); setLoading(false); return }
      setInvitation(invRes.data)
      setCategories(catRes.data || [])
      setEditableFields((fieldRes.data || []).filter(f => !FIXED_FIELDS.includes(f.field_name)))
    } catch (e) {
      console.error('取得エラー:', e)
      setError('招待情報の取得に失敗しました')
    } finally { setLoading(false) }
  }

  const handleChange = (name: string, value: any) => setFormData(p => ({ ...p, [name]: value }))

  // ===== ファイルアップロード =====
  const handleFileChange = (field: FormField, file: File | null) => {
    if (!file) return
    setFileObjects(prev => ({ ...prev, [field.field_name]: file }))
    const reader = new FileReader()
    reader.onload = e => setFilePreviews(prev => ({ ...prev, [field.field_name]: e.target?.result as string }))
    reader.readAsDataURL(file)
  }

  const uploadFile = async (fieldName: string, employeeId: number): Promise<string | null> => {
    const file = fileObjects[fieldName]
    if (!file) return null
    const ext = file.name.split('.').pop()
    const path = `${employeeId}/${fieldName}_${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('employee-documents').upload(path, file)
    if (error) { console.error('アップロードエラー:', error); return null }
    const { data } = supabase.storage.from('employee-documents').getPublicUrl(path)
    return data.publicUrl
  }

  // ===== 郵便番号自動補完 =====
  const handlePostalCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    const code = value.replace('-', '')
    if (code.length !== 7) return
    setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const addr = await fetchAddress(code)
    if (!addr) { setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'error' })); return }
    const catFields = editableFields.filter(f => f.category_id === field.category_id && f.field_name !== field.field_name)
    for (const f of catFields) {
      const val = resolveAddressField(f.field_name, addr)
      if (val !== null) handleChange(f.field_name, val)
    }
    setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'ok' }))
  }

  // ===== 銀行コード自動補完 =====
  const handleBankCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    if (value.length !== 4) return
    const sibs = editableFields.filter(f => f.category_id === field.category_id && f.field_type === 'text' && f.field_name !== field.field_name)
    if (!sibs.length) return
    setBankLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const name = await fetchBankName(value)
    if (name) { handleChange(sibs[0].field_name, name); setBankLookupStatus(p => ({ ...p, [field.field_name]: 'ok' })) }
    else setBankLookupStatus(p => ({ ...p, [field.field_name]: 'error' }))
  }

  // ===== 支店コード自動補完 =====
  const handleBranchCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    if (value.length !== 3) return
    const bankCodeField = editableFields.find(f => f.category_id === field.category_id && f.field_type === 'bank_code')
    const bankCode = bankCodeField ? (formData[bankCodeField.field_name] || '') : ''
    const sibs = editableFields.filter(f => f.category_id === field.category_id && f.field_type === 'text' && f.field_name !== field.field_name)
    const branchNameField = sibs.length >= 2 ? sibs[1] : sibs[0]
    if (!branchNameField) return
    setBankLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const name = await fetchBranchName(bankCode, value)
    if (name) { handleChange(branchNameField.field_name, name); setBankLookupStatus(p => ({ ...p, [field.field_name]: 'ok' })) }
    else setBankLookupStatus(p => ({ ...p, [field.field_name]: 'error' }))
  }

  const validate = () => {
    if (!formData.last_name || !formData.first_name) { alert('氏名を入力してください'); return false }
    if (!formData.password || formData.password.length < 8) { alert('パスワードは8文字以上で設定してください'); return false }
    if (formData.password !== formData.password_confirm) { alert('パスワードが一致しません'); return false }
    for (const f of editableFields) {
      if (f.required && f.field_type !== 'file' && !formData[f.field_name]) {
        alert(`「${f.field_label}」は必須項目です`); return false
      }
    }
    return true
  }

  const handleSubmit = async () => {
    if (!validate()) return
    try {
      setSubmitting(true)
      const { data: authData, error: authError } = await supabase.auth.signUp({ email: invitation.email, password: formData.password })
      if (authError) throw authError
      const { data: newEmp, error: empError } = await supabase.from('employees').insert([{
        name: `${invitation.last_name || formData.last_name} ${invitation.first_name || formData.first_name}`,
        last_name: invitation.last_name || formData.last_name,
        first_name: invitation.first_name || formData.first_name,
        employee_id: formData.employee_id || '',
        email: invitation.email,
        birth_date: formData.birth_date || null,
        phone: formData.phone || '',
        address: formData.address || '',
        department: invitation.department,
        department_code: invitation.department_code,
        position: invitation.position,
        employment_type: invitation.employment_type,
        location: invitation.location || '',
        hire_date: new Date().toISOString().split('T')[0],
        status: 'active',
        auth_user_id: authData.user?.id,
        is_admin: invitation.is_admin || false,
      }]).select('id').single()
      if (empError) throw empError

      // ファイルをアップロードしてURLをformDataに追加
      const fileFields = editableFields.filter(f => f.field_type === 'file' && fileObjects[f.field_name])
      for (const f of fileFields) {
        const url = await uploadFile(f.field_name, newEmp.id)
        if (url) formData[f.field_name] = url
      }

      const customRows = editableFields
        .filter(f => formData[f.field_name] !== undefined && formData[f.field_name] !== '')
        .map(f => ({ employee_id: newEmp.id, field_name: f.field_name, field_value: String(formData[f.field_name]) }))
      if (customRows.length > 0) await supabase.from('employee_custom_data').insert(customRows)
      await supabase.from('employee_invitations').update({ status: 'accepted', accepted_at: new Date().toISOString() }).eq('id', invitation.id)
      alert('登録が完了しました！ログインページに移動します。')
      router.push('/login')
    } catch (e: any) {
      console.error('登録エラー:', e)
      alert(`登録に失敗しました: ${e.message}`)
    } finally { setSubmitting(false) }
  }

  const renderInput = (field: FormField) => {
    const val = formData[field.field_name] ?? ''
    const bankStatus = bankLookupStatus[field.field_name]
    const postalStatus = postalLookupStatus[field.field_name]
    const preview = filePreviews[field.field_name]
    const fileObj = fileObjects[field.field_name]

    switch (field.field_type) {
      case 'file':
        return (
          <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', border: '2px dashed #d1d5db', borderRadius: '1rem', padding: '2rem', cursor: 'pointer', background: preview ? '#f0fdf4' : '#fafafa' }}>
            <input type="file" accept="image/*,.pdf" onChange={e => handleFileChange(field, e.target.files?.[0] || null)} style={{ display: 'none' }} />
            {preview ? (
              <div style={{ textAlign: 'center' }}>
                {fileObj?.type.startsWith('image/') ? (
                  <img src={preview} alt="プレビュー" style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '0.8rem', marginBottom: '0.8rem', objectFit: 'contain' }} />
                ) : (
                  <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>📄</div>
                )}
                <p style={{ fontSize: '1.3rem', color: '#10b981', fontWeight: 'bold' }}>✓ {fileObj?.name}</p>
                <p style={{ fontSize: '1.2rem', color: '#6b7280' }}>クリックして変更</p>
              </div>
            ) : (
              <>
                <span style={{ fontSize: '3rem' }}>📎</span>
                <span style={{ fontSize: '1.4rem', color: '#6b7280', fontWeight: 'bold' }}>クリックしてファイルを選択</span>
                <span style={{ fontSize: '1.2rem', color: '#9ca3af' }}>画像・PDF対応</span>
              </>
            )}
          </label>
        )
      case 'postal_code':
        return (
          <div style={{ position: 'relative' }}>
            <input type="text" value={val} maxLength={8} onChange={e => handlePostalCodeChange(field, e.target.value)} style={{ ...inputStyle, paddingRight: '4rem' }} placeholder="例: 1000001" />
            {postalStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}
            {postalStatus === 'ok'      && <span style={badgeStyle('#10b981')}>✓ 取得</span>}
            {postalStatus === 'error'   && <span style={badgeStyle('#ef4444')}>未発見</span>}
          </div>
        )
      case 'bank_code':
        return (
          <div style={{ position: 'relative' }}>
            <input type="text" value={val} maxLength={4} onChange={e => handleBankCodeChange(field, e.target.value)} style={{ ...inputStyle, paddingRight: '4rem' }} placeholder="例: 0001" />
            {bankStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}
            {bankStatus === 'ok'      && <span style={badgeStyle('#10b981')}>✓ 取得</span>}
            {bankStatus === 'error'   && <span style={badgeStyle('#ef4444')}>未発見</span>}
          </div>
        )
      case 'branch_code':
        return (
          <div style={{ position: 'relative' }}>
            <input type="text" value={val} maxLength={3} onChange={e => handleBranchCodeChange(field, e.target.value)} style={{ ...inputStyle, paddingRight: '4rem' }} placeholder="例: 001" />
            {bankStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}
            {bankStatus === 'ok'      && <span style={badgeStyle('#10b981')}>✓ 取得</span>}
            {bankStatus === 'error'   && <span style={badgeStyle('#ef4444')}>未発見</span>}
          </div>
        )
      case 'select': {
        const opts = parseOptions(field.options)
        return (
          <select value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle}>
            <option value="">選択してください</option>
            {opts.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        )
      }
      case 'date':
        return <input type="date" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} />
      case 'number':
        return <input type="number" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} />
      case 'textarea':
        return <textarea value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={{ ...inputStyle, minHeight: '100px', resize: 'vertical' }} placeholder={field.helper_text || ''} />
      case 'checkbox':
        return (
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={!!val} onChange={e => handleChange(field.field_name, e.target.checked)} style={{ width: '18px', height: '18px' }} />
            <span style={{ fontSize: '1.5rem' }}>{field.field_label}</span>
          </label>
        )
      default:
        return <input type="text" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} placeholder={field.helper_text || ''} />
    }
  }

    const fieldsByCategory = categories
    .map(cat => ({ cat, fields: editableFields.filter(f => f.category_id === cat.id).sort((a, b) => a.order_index - b.order_index) }))
    .filter(g => g.fields.length > 0)
  const uncategorizedFields = editableFields.filter(f => !f.category_id)

  if (loading) return <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}><div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div></div>
  if (error) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: '#f5f7fa' }}>
      <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', maxWidth: '500px', textAlign: 'center' }}>
        <div style={{ fontSize: '5rem', marginBottom: '2rem' }}>❌</div>
        <h1 style={{ fontSize: '2.4rem', fontWeight: 'bold', marginBottom: '1rem' }}>エラー</h1>
        <p style={{ fontSize: '1.6rem', color: '#666' }}>{error}</p>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa', padding: '2rem' }}>
      <div style={{ maxWidth: '700px', margin: '0 auto' }}>
        <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '2.5rem', borderRadius: '2rem', marginBottom: '2rem', textAlign: 'center' }}>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 900, margin: 0 }}>🎉 従業員登録</h1>
          <p style={{ fontSize: '1.5rem', marginTop: '0.8rem', opacity: 0.85 }}>以下のフォームに入力して登録を完了してください</p>
        </div>

        <div style={{ background: 'white', borderLeft: '4px solid #667eea', padding: '2rem', borderRadius: '1rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: '1.8rem', fontWeight: 'bold', marginBottom: '1.5rem', color: '#667eea' }}>📋 登録予定情報</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <InfoItem label="📧 メールアドレス" value={invitation.email} />
            <InfoItem label="🏢 部署" value={invitation.department || '未設定'} />
            <InfoItem label="👤 役職" value={invitation.position} />
            <InfoItem label="💼 雇用形態" value={invitation.employment_type} />
            {invitation.location && <InfoItem label="📍 勤務地" value={invitation.location} />}
          </div>
        </div>

        <div style={sectionStyle}>
          <h2 style={sectionTitleStyle}>👤 基本情報</h2>
          <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <div style={{ flex: 1 }}><FieldWrapper label="姓" required><input type="text" value={formData.last_name} onChange={e => handleChange('last_name', e.target.value)} placeholder="山田" style={inputStyle} /></FieldWrapper></div>
            <div style={{ flex: 1 }}><FieldWrapper label="名" required><input type="text" value={formData.first_name} onChange={e => handleChange('first_name', e.target.value)} placeholder="太郎" style={inputStyle} /></FieldWrapper></div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
            <FieldWrapper label="社員番号"><input type="text" value={formData.employee_id} onChange={e => handleChange('employee_id', e.target.value)} placeholder="EMP001" style={inputStyle} /></FieldWrapper>
            <FieldWrapper label="生年月日"><input type="date" value={formData.birth_date} onChange={e => handleChange('birth_date', e.target.value)} style={inputStyle} /></FieldWrapper>
          </div>
          <FieldWrapper label="電話番号"><input type="tel" value={formData.phone} onChange={e => handleChange('phone', e.target.value)} placeholder="090-1234-5678" style={inputStyle} /></FieldWrapper>
          <div style={{ marginTop: '1.5rem' }}>
            <FieldWrapper label="住所"><textarea value={formData.address} onChange={e => handleChange('address', e.target.value)} placeholder="東京都渋谷区..." style={{ ...inputStyle, minHeight: '80px', resize: 'vertical' }} /></FieldWrapper>
          </div>
        </div>

        {fieldsByCategory.map(({ cat, fields }) => (
          <div key={cat.id} style={sectionStyle}>
            <h2 style={sectionTitleStyle}>{cat.category_label}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {fields.map(field => (
                <FieldWrapper key={field.id} label={field.field_label} required={field.required} helperText={field.helper_text}>
                  {renderInput(field)}
                </FieldWrapper>
              ))}
            </div>
          </div>
        ))}

        {uncategorizedFields.length > 0 && (
          <div style={sectionStyle}>
            <h2 style={sectionTitleStyle}>📝 追加情報</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {uncategorizedFields.map(field => (
                <FieldWrapper key={field.id} label={field.field_label} required={field.required} helperText={field.helper_text}>
                  {renderInput(field)}
                </FieldWrapper>
              ))}
            </div>
          </div>
        )}

        <div style={{ ...sectionStyle, background: '#fffbeb', border: '2px solid #fde68a' }}>
          <h2 style={{ ...sectionTitleStyle, color: '#92400e' }}>🔒 パスワード設定</h2>
          <p style={{ fontSize: '1.4rem', color: '#78350f', marginBottom: '1.5rem' }}>ログイン用のパスワードを設定してください（8文字以上）</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <FieldWrapper label="パスワード" required><input type="password" value={formData.password} onChange={e => handleChange('password', e.target.value)} placeholder="8文字以上" style={inputStyle} /></FieldWrapper>
            <FieldWrapper label="パスワード（確認）" required><input type="password" value={formData.password_confirm} onChange={e => handleChange('password_confirm', e.target.value)} placeholder="もう一度入力してください" style={inputStyle} /></FieldWrapper>
          </div>
        </div>

        <button onClick={handleSubmit} disabled={submitting} style={{ width: '100%', padding: '1.8rem', background: submitting ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1.5rem', fontSize: '1.8rem', fontWeight: 'bold', cursor: submitting ? 'not-allowed' : 'pointer', boxShadow: '0 4px 15px rgba(16,185,129,0.4)', marginBottom: '3rem' }}>
          {submitting ? '登録中...' : '✅ 登録を完了する'}
        </button>
      </div>
    </div>
  )
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: 'flex', fontSize: '1.5rem' }}>
      <span style={{ fontWeight: 600, color: '#666', minWidth: '160px' }}>{label}:</span>
      <span style={{ color: '#333' }}>{value}</span>
    </div>
  )
}

function FieldWrapper({ label, required, helperText, children }: { label: string; required?: boolean; helperText?: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 600, color: '#333', marginBottom: '0.5rem' }}>
        {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
      </label>
      {helperText && <p style={{ fontSize: '1.3rem', color: '#6b7280', marginBottom: '0.6rem', background: '#f3f4f6', padding: '0.6rem 1rem', borderRadius: '0.5rem', borderLeft: '3px solid #d1d5db' }}>💡 {helperText}</p>}
      {children}
    </div>
  )
}

const badgeStyle = (color: string): React.CSSProperties => ({
  position: 'absolute', right: '0.8rem', top: '50%', transform: 'translateY(-50%)',
  background: color, color: 'white', fontSize: '1.1rem', fontWeight: 'bold',
  padding: '0.2rem 0.6rem', borderRadius: '0.4rem', whiteSpace: 'nowrap',
})
const sectionStyle: React.CSSProperties = { background: 'white', padding: '2.5rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }
const sectionTitleStyle: React.CSSProperties = { fontSize: '2rem', fontWeight: 'bold', color: '#333', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '1.2rem 1.5rem', fontSize: '1.6rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }