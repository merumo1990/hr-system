'use client'

import React, { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import VideoBackground from '@/app/components/VideoBackground'

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  options?: string
  required: boolean
  order_index: number
  employee_editable: boolean
  employee_permission: string
  helper_text?: string
  category_id?: number
}

interface FormCategory {
  id: number
  category_name: string
  category_label: string
  order_index: number
}

const parseOptions = (options?: string | string[]): string[] => {
  if (!options) return []
  if (Array.isArray(options)) return options
  try {
    const parsed = JSON.parse(options)
    return Array.isArray(parsed) ? parsed : options.split(',').map(s => s.trim()).filter(Boolean)
  } catch {
    return options.split(',').map(s => s.trim()).filter(Boolean)
  }
}

// 招待フォームでは employees テーブルに保存するカラムのみ除外
// age・gender は employees テーブルに insert しないので除外しない（employee_custom_data 経由で保存）
const FIXED_FIELDS = ['last_name', 'first_name', 'name', 'email', 'department', 'department_code', 'position', 'employment_type', 'location', 'status', 'join_date']

// 招待のロールIDを解決する（role_idカラムがない場合はis_adminとロール名で推定）
function resolveRoleId(
  invitation: any,
  roles: { id: number; name: string; is_admin_role: boolean; admin_permissions: any }[]
): number | null {
  // role_idカラムが存在してかつ値がある場合はそのまま使用
  if (invitation.role_id) return invitation.role_id

  if (!roles.length) return null

  if (invitation.is_admin) {
    // 管理者: admin_permissionsがnullでない（全権管理者ではない）ロールを優先
    const adminRole =
      roles.find(r => r.is_admin_role && r.admin_permissions !== null) ||
      roles.find(r => r.is_admin_role)
    return adminRole?.id ?? null
  } else {
    // 従業員: is_admin_role=falseのロール
    const empRole = roles.find(r => !r.is_admin_role)
    return empRole?.id ?? null
  }
}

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

  const [step, setStep] = useState<'password' | 'form'>('password')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [invitation, setInvitation] = useState<any>(null)
  const [error, setError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [editableFields, setEditableFields] = useState<FormField[]>([])
  const [bankLookupStatus, setBankLookupStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({})
  const [postalLookupStatus, setPostalLookupStatus] = useState<Record<string, 'loading' | 'ok' | 'error'>>({})
  const [fileObjects, setFileObjects] = useState<Record<string, File>>({})
  const [filePreviews, setFilePreviews] = useState<Record<string, string>>({})
  const [insuranceModes, setInsuranceModes] = useState<Record<string, 'known' | 'new' | 'unknown'>>({})
  const [formData, setFormData] = useState<Record<string, any>>({
    last_name: '', first_name: '',
    password: '', password_confirm: '',
  })
  const [allRoles, setAllRoles] = useState<{ id: number; name: string; is_admin_role: boolean; admin_permissions: any }[]>([])

  useEffect(() => { fetchAll() }, [token])

  const fetchAll = async () => {
    try {
      const [invRes, fieldRes, catRes, rolesRes] = await Promise.all([
        supabase.from('employee_invitations').select('*').eq('token', token).eq('status', 'pending').single(),
        supabase.from('form_fields').select('*').eq('is_active', true).order('order_index'),
        supabase.from('form_categories').select('*').eq('is_active', true).order('order_index'),
        supabase.from('roles').select('id, name, is_admin_role, admin_permissions').order('id'),
      ])
      setAllRoles(rolesRes.data || [])
      if (invRes.error || !invRes.data) { setError('招待が見つからないか、既に使用されています'); setLoading(false); return }
      if (new Date(invRes.data.expires_at) < new Date()) { setError('この招待リンクは有効期限切れです'); setLoading(false); return }
      setInvitation(invRes.data)
      // 管理者が入力した情報をフォームに事前反映
      setFormData(prev => ({
        ...prev,
        last_name: invRes.data.last_name || '',
        first_name: invRes.data.first_name || '',
      }))
      setCategories(catRes.data || [])
      // 招待フォーム設定で「入力可能（edit）」に設定されたフィールドのみ表示
      const filtered = (fieldRes.data || []).filter(f =>
        f.employee_permission === 'edit' && !FIXED_FIELDS.includes(f.field_name)
      )
      setEditableFields(filtered)
      // required な select フィールドは最初の選択肢を初期値としてセット
      const initialSelects: Record<string, any> = {}
      filtered.forEach(f => {
        if (f.field_type === 'select' && f.required) {
          const opts = parseOptions(f.options)
          if (opts.length > 0) initialSelects[f.field_name] = opts[0]
        }
      })
      if (Object.keys(initialSelects).length > 0) {
        setFormData(prev => ({ ...prev, ...initialSelects }))
      }
    } catch (e) {
      console.error('取得エラー:', e)
      setError('招待情報の取得に失敗しました')
    } finally { setLoading(false) }
  }

  const handleChange = (name: string, value: any) => {
    setFormData(p => {
      const updated = { ...p, [name]: value }
      // 生年月日→年齢 自動計算
      if (name === 'birth_date' && value) {
        const birth = new Date(value)
        const today = new Date()
        let age = today.getFullYear() - birth.getFullYear()
        const m = today.getMonth() - birth.getMonth()
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--
        if (age >= 0) updated['age'] = String(age)
      }
      return updated
    })
  }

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
      if (f.required && f.field_type !== 'file') {
        // required select は初期値がセットされているので空欄チェックをスキップ（最初の選択肢が入っている）
        const val = formData[f.field_name]
        if (!val) { alert(`「${f.field_label}」は必須項目です`); return false }
      }
    }
    // 「今年1月1日時点の住所」が「異なる」の場合、詳細住所を必須チェック
    const jan1Field = editableFields.find(f => f.field_label.includes('1月1日時点'))
    if (jan1Field && formData[jan1Field.field_name] === '異なる' && !formData['jan1_address_detail']) {
      alert('今年1月1日時点の住所（詳細）を入力してください')
      return false
    }
    return true
  }

  const handleSubmit = async () => {
    if (!validate()) return
    try {
      setSubmitting(true)
      const { data: authData, error: authError } = await supabase.auth.signUp({ email: invitation.email, password: formData.password })
      if (authError) throw authError
      const lastName = formData.last_name || invitation.last_name || ''
      const firstName = formData.first_name || invitation.first_name || ''
      // employees テーブルには固定カラムのみ保存（age・gender も employees に保存）
      const { data: newEmp, error: empError } = await supabase.from('employees').insert([{
        name: `${lastName} ${firstName}`,
        last_name: lastName,
        first_name: firstName,
        email: invitation.email,
        department: invitation.department || '未設定',
        department_code: invitation.department_code || '',
        position: invitation.position || '',
        employment_type: invitation.employment_type || '',
        location: invitation.location || '',
        join_date: new Date().toISOString().split('T')[0],
        status: '在籍',
        auth_user_id: authData.user?.id,
        is_admin: invitation.is_admin || false,
        role_id: resolveRoleId(invitation, allRoles),
        age: formData.age ? parseInt(formData.age) : null,
        gender: formData.gender || null,
      }]).select('id').single()
      if (empError) throw empError

      // ファイルをアップロードしてURLをformDataに追加
      const fileFields = editableFields.filter(f => f.field_type === 'file' && fileObjects[f.field_name])
      for (const f of fileFields) {
        const url = await uploadFile(f.field_name, newEmp.id)
        if (url) formData[f.field_name] = url
      }

      // editableFields の値を employee_custom_data に保存
      const customRows = editableFields
        .filter(f => !['age', 'gender'].includes(f.field_name)) // age・gender は employees テーブルに保存済み
        .filter(f => formData[f.field_name] !== undefined && formData[f.field_name] !== '')
        .map(f => ({ employee_id: newEmp.id, field_name: f.field_name, field_value: String(formData[f.field_name]) }))

      // birth_date は editableFields に含まれていない場合も保存
      if (formData.birth_date && !customRows.find(r => r.field_name === 'birth_date')) {
        customRows.push({ employee_id: newEmp.id, field_name: 'birth_date', field_value: String(formData.birth_date) })
      }
      // 条件付きフィールド（1月1日時点の住所詳細）を保存
      if (formData['jan1_address_detail']) {
        customRows.push({ employee_id: newEmp.id, field_name: 'jan1_address_detail', field_value: String(formData['jan1_address_detail']) })
      }
      if (customRows.length > 0) await supabase.from('employee_custom_data').insert(customRows)
      await supabase.from('employee_invitations').update({ status: 'accepted', accepted_at: new Date().toISOString() }).eq('id', invitation.id)
      alert('登録が完了しました！ログインページに移動します。')
      router.push('/login')
    } catch (e: any) {
      console.error('登録エラー:', e)
      alert(`登録に失敗しました: ${e.message}`)
    } finally { setSubmitting(false) }
  }

  // 雇用保険番号フィールドかどうかを判定
  const isInsuranceNumberField = (field: FormField) => {
    const n = field.field_name.toLowerCase()
    const l = field.field_label
    return (n.includes('employment_insurance') || n.includes('hoken') || l.includes('雇用保険')) &&
      (n.includes('number') || n.includes('num') || n.includes('no') || l.includes('番号'))
  }

  const renderInput = (field: FormField) => {
    const val = formData[field.field_name] ?? ''
    const bankStatus = bankLookupStatus[field.field_name]
    const postalStatus = postalLookupStatus[field.field_name]
    const preview = filePreviews[field.field_name]
    const fileObj = fileObjects[field.field_name]

    // 年齢フィールド: 生年月日があれば自動計算・読み取り専用
    if (field.field_name === 'age') {
      const hasBirthDate = !!formData['birth_date']
      return (
        <div style={{ position: 'relative' }}>
          <input type="number" value={val}
            readOnly={hasBirthDate}
            onChange={e => !hasBirthDate && handleChange(field.field_name, e.target.value)}
            style={{ ...inputStyle, background: hasBirthDate ? '#f3f4f6' : 'white', paddingRight: hasBirthDate ? '6rem' : undefined }} />
          {hasBirthDate && <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1.1rem', color: '#10b981', fontWeight: 700 }}>自動計算</span>}
        </div>
      )
    }

    // 雇用保険番号フィールド専用UI
    if (isInsuranceNumberField(field)) {
      const mode = insuranceModes[field.field_name] || 'known'
      const setMode = (m: 'known' | 'new' | 'unknown') => {
        setInsuranceModes(prev => ({ ...prev, [field.field_name]: m }))
        if (m === 'new' || m === 'unknown') {
          handleChange(field.field_name, '0000-000000-0')
        } else {
          handleChange(field.field_name, '')
        }
      }
      return (
        <div>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.2rem' }}>
            {[
              { value: 'known' as const, label: '番号がわかる', icon: '✅' },
              { value: 'new' as const, label: '新規加入', icon: '🆕' },
              { value: 'unknown' as const, label: 'わからない', icon: '❓' },
            ].map(opt => (
              <button key={opt.value} type="button" onClick={() => setMode(opt.value)}
                style={{ flex: 1, padding: '0.8rem 0.5rem', borderRadius: '0.8rem', border: `2px solid ${mode === opt.value ? '#667eea' : '#e5e7eb'}`, background: mode === opt.value ? '#f0f0ff' : 'white', color: mode === opt.value ? '#667eea' : '#6b7280', fontSize: '1.3rem', fontWeight: mode === opt.value ? 700 : 400, cursor: 'pointer' }}>
                {opt.icon} {opt.label}
              </button>
            ))}
          </div>
          {(mode === 'new' || mode === 'unknown') ? (
            <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: '0.8rem', padding: '1.2rem 1.5rem', fontSize: '1.4rem', color: '#92400e' }}>
              ⚠️ {mode === 'new' ? '新規加入のため、' : '番号が不明のため、'}暫定で <strong>0000-000000-0</strong> を登録します。判明次第、管理者へお知らせください。
              <div style={{ marginTop: '0.6rem', ...inputStyle, background: '#fde68a', color: '#92400e', fontWeight: 700, textAlign: 'center', borderColor: '#f59e0b', padding: '0.8rem' }}>
                0000-000000-0
              </div>
            </div>
          ) : (
            <input type="text" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} placeholder={field.helper_text || '例）1234-567890-9'} />
          )}
        </div>
      )
    }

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
        // required な select は空欄オプションなし・最初の選択肢をデフォルト
        const isNoEmpty = field.required && opts.length > 0
        const displayVal = val || (isNoEmpty ? opts[0] : '')
        // 「今年1月1日時点の住所」フィールド判定
        return (
          <select value={displayVal} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle}>
            {!isNoEmpty && <option value="">選択してください</option>}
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

    const handlePasswordNext = (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError('')
    if (!formData.password || formData.password.length < 8) {
      setPasswordError('パスワードは8文字以上で設定してください')
      return
    }
    if (formData.password !== formData.password_confirm) {
      setPasswordError('パスワードが一致しません')
      return
    }
    setStep('form')
  }

  const fieldsByCategory = categories
    .map(cat => ({ cat, fields: editableFields.filter(f => f.category_id === cat.id).sort((a, b) => a.order_index - b.order_index) }))
    .filter(g => g.fields.length > 0)
  const uncategorizedFields = editableFields.filter(f => !f.category_id)

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: '#0f0c29' }}>
      <div style={{ fontSize: '2rem', color: 'rgba(255,255,255,0.6)' }}>⏳ 読み込み中...</div>
    </div>
  )
  if (error) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', background: '#0f0c29' }}>
      <div style={{ background: 'rgba(10,8,30,0.7)', backdropFilter: 'blur(20px)', padding: '4rem', borderRadius: '2rem', border: '1px solid rgba(255,255,255,0.12)', maxWidth: '500px', textAlign: 'center' }}>
        <div style={{ fontSize: '5rem', marginBottom: '2rem' }}>❌</div>
        <h1 style={{ fontSize: '2.4rem', fontWeight: 'bold', color: 'white', marginBottom: '1rem' }}>エラー</h1>
        <p style={{ fontSize: '1.6rem', color: 'rgba(255,255,255,0.5)' }}>{error}</p>
      </div>
    </div>
  )

  // ===== Step 1: パスワード設定（ログインと同じダークUI） =====
  if (step === 'password') {
    return (
      <div style={{
        display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center',
        position: 'relative', overflow: 'hidden', background: '#0f0c29',
      }}>
        <VideoBackground overlayOpacity={0.45} />
        <div style={{
          position: 'relative', zIndex: 10, width: '92%', maxWidth: '780px',
          background: 'rgba(10,8,30,0.55)', backdropFilter: 'blur(32px)', WebkitBackdropFilter: 'blur(32px)',
          borderRadius: '2.8rem', border: '1px solid rgba(255,255,255,0.13)',
          boxShadow: '0 40px 100px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.1)',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '5rem 6rem 3.5rem', textAlign: 'center', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ fontSize: '3rem', fontWeight: 900, letterSpacing: '0.22em', color: 'white', textShadow: '0 0 30px rgba(249,115,22,0.4)' }}>IGNIS</div>
            <div style={{ fontSize: '1.15rem', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.45)', fontWeight: 600, marginTop: '0.3rem' }}>HR SYSTEM</div>
            <p style={{ fontSize: '1.7rem', fontWeight: 700, color: 'white', marginTop: '2rem' }}>ようこそ！パスワードを設定してください</p>
            <p style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.4)', marginTop: '0.6rem' }}>{invitation?.email}</p>
          </div>
          <div style={{ padding: '4rem 6rem 5rem' }}>
            <form onSubmit={handlePasswordNext}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div>
                  <label style={darkLabelStyle}>パスワード</label>
                  <input type="password" value={formData.password}
                    onChange={e => handleChange('password', e.target.value)}
                    placeholder="8文字以上" required style={darkInputStyle} />
                </div>
                <div>
                  <label style={darkLabelStyle}>パスワード（確認）</label>
                  <input type="password" value={formData.password_confirm}
                    onChange={e => handleChange('password_confirm', e.target.value)}
                    placeholder="もう一度入力してください" required style={darkInputStyle} />
                </div>
                {passwordError && (
                  <div style={{ background: 'rgba(239,68,68,0.13)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5', padding: '1.3rem 1.6rem', borderRadius: '1.1rem', fontSize: '1.4rem', textAlign: 'center' }}>
                    ⚠️ {passwordError}
                  </div>
                )}
                <button type="submit" style={{
                  width: '100%', padding: '1.9rem',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '1.4rem',
                  fontSize: '1.8rem', fontWeight: 'bold', cursor: 'pointer',
                  boxShadow: '0 10px 35px rgba(102,126,234,0.45)', letterSpacing: '0.05em',
                }}>
                  次へ →
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // ===== Step 2: 登録フォーム（通常の管理画面スタイル・全幅） =====
  return (
    <div style={{ minHeight: '100vh', background: '#f5f7fa', padding: '2rem' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        {/* ヘッダー */}
        <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '2.5rem 3rem', borderRadius: '2rem', marginBottom: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '1.2rem', letterSpacing: '0.3em', opacity: 0.7, fontWeight: 600 }}>IGNIS HR SYSTEM</div>
            <h1 style={{ fontSize: '2.6rem', fontWeight: 900, margin: '0.4rem 0 0' }}>従業員登録</h1>
          </div>
          <div style={{ textAlign: 'right', fontSize: '1.4rem', opacity: 0.85 }}>
            <div>{invitation.email}</div>
            <button onClick={() => setStep('password')} style={{ marginTop: '0.5rem', background: 'rgba(255,255,255,0.2)', border: '1px solid rgba(255,255,255,0.4)', color: 'white', borderRadius: '0.6rem', padding: '0.4rem 1rem', fontSize: '1.2rem', cursor: 'pointer' }}>
              ← パスワード変更
            </button>
          </div>
        </div>

        {/* 登録予定情報 */}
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

        {/* form_fields のカテゴリをそのまま使用。最初の基本情報カテゴリには姓・名を先頭に統合 */}
        {fieldsByCategory.length === 0 && (
          <div style={sectionStyle}>
            <h2 style={sectionTitleStyle}>👤 基本情報</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <FieldWrapper label="姓" required><input type="text" value={formData.last_name} onChange={e => handleChange('last_name', e.target.value)} placeholder="山田" style={inputStyle} /></FieldWrapper>
              <FieldWrapper label="名" required><input type="text" value={formData.first_name} onChange={e => handleChange('first_name', e.target.value)} placeholder="太郎" style={inputStyle} /></FieldWrapper>
            </div>
          </div>
        )}

        {fieldsByCategory.map(({ cat, fields }, idx) => {
          // 「基本情報」カテゴリ（名前に「基本」を含む、またはorder最小）に姓・名を先頭統合
          const isBasicCat = cat.category_label.includes('基本') || cat.category_name === 'basic_info' || idx === 0
          return (
            <div key={cat.id} style={sectionStyle}>
              <h2 style={sectionTitleStyle}>{cat.category_label}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
                {isBasicCat && (
                  <>
                    <FieldWrapper label="姓" required>
                      <input type="text" value={formData.last_name} onChange={e => handleChange('last_name', e.target.value)} placeholder="山田" style={inputStyle} />
                    </FieldWrapper>
                    <FieldWrapper label="名" required>
                      <input type="text" value={formData.first_name} onChange={e => handleChange('first_name', e.target.value)} placeholder="太郎" style={inputStyle} />
                    </FieldWrapper>
                  </>
                )}
                {fields.map(field => (
                  <React.Fragment key={field.id}>
                    <div style={field.field_type === 'textarea' || field.field_type === 'file' ? { gridColumn: '1 / -1' } : {}}>
                      <FieldWrapper label={field.field_label} required={field.required} helperText={field.helper_text}>
                        {renderInput(field)}
                      </FieldWrapper>
                    </div>
                    {/* 「今年1月1日時点の住所」が「異なる」の場合、詳細住所入力欄を全幅で表示 */}
                    {field.field_label.includes('1月1日時点') && formData[field.field_name] === '異なる' && (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <FieldWrapper label="今年1月1日時点の住所（詳細）" required>
                          <input
                            type="text"
                            value={formData['jan1_address_detail'] || ''}
                            onChange={e => handleChange('jan1_address_detail', e.target.value)}
                            placeholder="例）東京都渋谷区〇〇1-2-3"
                            style={inputStyle}
                          />
                        </FieldWrapper>
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )
        })}

        {uncategorizedFields.length > 0 && (
          <div style={sectionStyle}>
            <h2 style={sectionTitleStyle}>📝 追加情報</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
              {uncategorizedFields.map(field => (
                <React.Fragment key={field.id}>
                  <div style={field.field_type === 'textarea' || field.field_type === 'file' ? { gridColumn: '1 / -1' } : {}}>
                    <FieldWrapper label={field.field_label} required={field.required} helperText={field.helper_text}>
                      {renderInput(field)}
                    </FieldWrapper>
                  </div>
                  {field.field_label.includes('1月1日時点') && formData[field.field_name] === '異なる' && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <FieldWrapper label="今年1月1日時点の住所（詳細）" required>
                        <input
                          type="text"
                          value={formData['jan1_address_detail'] || ''}
                          onChange={e => handleChange('jan1_address_detail', e.target.value)}
                          placeholder="例）東京都渋谷区〇〇1-2-3"
                          style={inputStyle}
                        />
                      </FieldWrapper>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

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
const darkLabelStyle: React.CSSProperties = { display: 'block', fontSize: '1.45rem', fontWeight: 600, color: 'rgba(255,255,255,0.65)', marginBottom: '0.8rem', letterSpacing: '0.05em' }
const darkInputStyle: React.CSSProperties = { width: '100%', padding: '1.6rem 1.8rem', fontSize: '1.7rem', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '1.1rem', outline: 'none', color: 'white', transition: 'border-color 0.3s', boxSizing: 'border-box' }