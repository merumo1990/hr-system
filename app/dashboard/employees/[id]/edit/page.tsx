'use client'

import { useState, useEffect, use, useMemo, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import DepartmentHierarchicalSelector from '@/app/components/DepartmentHierarchicalSelector'
import { ImeInput, ImeTextarea } from '@/app/components/ImeInput'

const FIXED_FIELDS = ['last_name', 'first_name', 'name', 'email', 'department', 'department_code', 'position', 'employment_type', 'location', 'status', 'join_date', 'age', 'gender']

const calcTenure = (joinDate: string): string => {
  if (!joinDate) return '-'
  const join = new Date(joinDate)
  const now = new Date()
  const months = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth())
  if (months < 0) return '-'
  const y = Math.floor(months / 12), m = months % 12
  return y > 0 ? (m > 0 ? `${y}年${m}か月` : `${y}年`) : `${m}か月`
}

const FIXED_FIELD_LABELS: Record<string, string> = {
  last_name: '姓', first_name: '名', email: 'メールアドレス', department: '部署',
  position: '役職', employment_type: '雇用形態', location: '勤務地',
  status: 'ステータス', join_date: '入社日', age: '年齢', gender: '性別',
}

interface FormCategory { id: number; category_name: string; category_label: string; description?: string; order_index: number }
interface FormField { id: number; field_name: string; field_label: string; field_type: string; category_id?: number; field_group?: string; placeholder?: string; options?: any; required: boolean; order_index: number; is_active: boolean }
interface FamilyMember {
  id: number; employee_id: number; relationship: string;
  last_name?: string; first_name?: string; name?: string;
  last_name_kana?: string; first_name_kana?: string;
  birth_date?: string; gender?: string; phone?: string;
  occupation?: string; residence?: string; family_code?: string;
  disability_type?: string; disability_grade?: string;
  disability_cert_date?: string; disability_cert_image_url?: string;
  maternal_handbook_image_url?: string;
  social_insurance_status?: string; annual_income?: number; monthly_income?: number;
  social_insurance_start_date?: string; social_insurance_reason?: string;
  social_insurance_end_date?: string;
  tax_status?: string; annual_estimated_income?: number;
  tax_start_date?: string; tax_reason?: string;
  tax_end_date?: string;
  social_insurance_deletion_reason?: string;
  deletion_reason?: string;
  my_number_status: string;
}

const parseOptions = (options?: any): string[] => {
  if (!options) return []
  if (Array.isArray(options)) return options
  try { return JSON.parse(options) } catch { return options.split(',').map((s: string) => s.trim()).filter(Boolean) }
}

const fetchBankName = async (bankCode: string): Promise<string> => {
  if (bankCode.length !== 4) return ''
  try { const r = await fetch(`https://bank.teraren.com/banks/${bankCode}.json`); if (!r.ok) return ''; const d = await r.json(); return d.name || '' } catch { return '' }
}
const fetchBranchName = async (bankCode: string, branchCode: string): Promise<string> => {
  if (bankCode.length !== 4 || branchCode.length !== 3) return ''
  try { const r = await fetch(`https://bank.teraren.com/banks/${bankCode}/branches/${branchCode}.json`); if (!r.ok) return ''; const d = await r.json(); return d.name || '' } catch { return '' }
}

const PREF_KANA: Record<string, string> = { '北海道':'ホッカイドウ','青森県':'アオモリケン','岩手県':'イワテケン','宮城県':'ミヤギケン','秋田県':'アキタケン','山形県':'ヤマガタケン','福島県':'フクシマケン','茨城県':'イバラキケン','栃木県':'トチギケン','群馬県':'グンマケン','埼玉県':'サイタマケン','千葉県':'チバケン','東京都':'トウキョウト','神奈川県':'カナガワケン','新潟県':'ニイガタケン','富山県':'トヤマケン','石川県':'イシカワケン','福井県':'フクイケン','山梨県':'ヤマナシケン','長野県':'ナガノケン','岐阜県':'ギフケン','静岡県':'シズオカケン','愛知県':'アイチケン','三重県':'ミエケン','滋賀県':'シガケン','京都府':'キョウトフ','大阪府':'オオサカフ','兵庫県':'ヒョウゴケン','奈良県':'ナラケン','和歌山県':'ワカヤマケン','鳥取県':'トットリケン','島根県':'シマネケン','岡山県':'オカヤマケン','広島県':'ヒロシマケン','山口県':'ヤマグチケン','徳島県':'トクシマケン','香川県':'カガワケン','愛媛県':'エヒメケン','高知県':'コウチケン','福岡県':'フクオカケン','佐賀県':'サガケン','長崎県':'ナガサキケン','熊本県':'クマモトケン','大分県':'オオイタケン','宮崎県':'ミヤザキケン','鹿児島県':'カゴシマケン','沖縄県':'オキナワケン' }
const toKatakana = (s: string) => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
const fetchAddress = async (postalCode: string) => {
  const code = postalCode.replace('-', '')
  if (code.length !== 7) return null
  try {
    const r = await fetch(`https://geoapi.heartrails.com/api/json?method=searchByPostal&postal=${code}`)
    if (!r.ok) return null
    const d = await r.json()
    if (!d.response?.location?.length) return null
    const loc = d.response.location[0]
    return { pref: loc.prefecture||'', city: loc.city||'', town: loc.town||'', prefKana: PREF_KANA[loc.prefecture]||'', cityKana: toKatakana(loc.city_kana||''), townKana: toKatakana(loc.town_kana||'') }
  } catch { return null }
}
const resolveAddressField = (fieldName: string, addr: any): string | null => {
  const n = fieldName.toLowerCase()
  if (n.includes('postal') || n.includes('zip')) return null
  if (n.includes('kana')) return addr.prefKana + addr.cityKana + addr.townKana
  if (n.includes('prefectur') || n.includes('pref')) return addr.pref
  if (n.includes('municipalit') || n.includes('city')) return addr.city
  if (n.includes('street') && !n.includes('mansion') && !n.includes('building') && !n.includes('document') && !n.includes('confirm')) return addr.town
  return null
}

const RELATIONSHIPS_OTHER = ['長男', '長女', '次男', '次女', '三男', '三女', '長兄', '次兄', '長姉', '次姉', '弟', '妹', '父', '母', '祖父', '祖母', '義父', '義母', 'その他']
const SOCIAL_INS_OPTIONS = ['扶養しない', '扶養する', '不明']
const TAX_OPTIONS = ['扶養しない', '扶養しない（同一生計配偶者）', '扶養する（源泉控除対象者）', '配偶者特別控除対象者', '不明']
const DISABILITY_CATEGORIES = ['一般の障害者', '特別障害者', '同居特別障害者']
const DISABILITY_CERT_TYPES = [
  '身体障害者手帳1級', '身体障害者手帳2級', '身体障害者手帳3級',
  '身体障害者手帳4級', '身体障害者手帳5級', '身体障害者手帳6級',
  '精神障害者保健福祉手帳1級', '精神障害者保健福祉手帳2級', '精神障害者保健福祉手帳3級',
  '療育手帳A', '療育手帳B', 'その他',
]

export default function EditEmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [activeTab, setActiveTab] = useState<'info' | 'family'>('info')
  const [categories, setCategories] = useState<FormCategory[]>([])
  const [fields, setFields] = useState<FormField[]>([])
  const fieldsByName = useMemo(() => fields.reduce((acc, f) => { acc[f.field_name] = f; return acc }, {} as Record<string, FormField>), [fields])
  const getFieldOptions = (name: string, defaults: string[]) => { const opts = parseOptions(fieldsByName[name]?.options); return opts.length > 0 ? opts : defaults }
  const getFieldLabel = (name: string, defaultLabel: string) => fieldsByName[name]?.field_label ?? defaultLabel
  const getFieldRequired = (name: string, defaultRequired: boolean) => fieldsByName[name]?.required ?? defaultRequired
  const isFieldActive = (name: string) => name in fieldsByName
  const [activeSection, setActiveSection] = useState('basic')
  const [bankLookupStatus, setBankLookupStatus] = useState<Record<string, 'loading'|'ok'|'error'>>({})
  const [postalLookupStatus, setPostalLookupStatus] = useState<Record<string, 'loading'|'ok'|'error'>>({})
  const [fileObjects, setFileObjects] = useState<Record<string, File>>({})
  const [filePreviews, setFilePreviews] = useState<Record<string, string>>({})
  const [formValues, setFormValues] = useState<Record<string, any>>({
    last_name: '', first_name: '', email: '', department: '', department_code: '',
    position: '一般', employment_type: '正社員', location: '東京', status: '在籍', join_date: '', age: '', gender: '',
  })
  const [originalValues, setOriginalValues] = useState<Record<string, any>>({})

  // 家族情報
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([])
  const [showFamilyForm, setShowFamilyForm] = useState(false)
  const [editingFamily, setEditingFamily] = useState<FamilyMember | null>(null)
  const [relationshipType, setRelationshipType] = useState<'配偶者' | 'その他'>('その他')
  const [familyForm, setFamilyForm] = useState<Record<string, any>>({
    relationship: '', last_name: '', first_name: '', last_name_kana: '', first_name_kana: '',
    birth_date: '', gender: '', phone: '', occupation: '', residence: '同居', family_code: '',
    disability_type: '', disability_grade: '', disability_cert_date: '', disability_cert_image_url: '',
    maternal_handbook_image_url: '',
    social_insurance_status: '扶養しない', annual_income: 0, monthly_income: 0,
    social_insurance_start_date: '', social_insurance_reason: '', social_insurance_end_date: '',
    tax_status: '扶養しない', annual_estimated_income: 0, tax_start_date: '', tax_reason: '', tax_end_date: '', social_insurance_deletion_reason: '', deletion_reason: '',
  })
  const [savingFamily, setSavingFamily] = useState(false)
  const [showFamilyDeleteConfirm, setShowFamilyDeleteConfirm] = useState<number | null>(null)

  useEffect(() => { fetchAll() }, [id])

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [empRes, catRes, fieldRes] = await Promise.all([
        supabase.from('employees').select('*').eq('id', id).single(),
        supabase.from('form_categories').select('*').eq('is_active', true).order('order_index'),
        supabase.from('form_fields').select('*').eq('is_active', true).order('order_index'),
      ])
      if (empRes.error) throw empRes.error
      const emp = empRes.data
      setCategories(catRes.data || [])
      setFields((fieldRes.data || []).sort((a, b) => a.order_index - b.order_index))
      const base: Record<string, any> = {
        last_name: emp.last_name || '', first_name: emp.first_name || '', email: emp.email || '',
        department: emp.department || '', department_code: emp.department_code || '',
        position: emp.position || '一般', employment_type: emp.employment_type || '正社員',
        location: emp.location || '東京', status: emp.status || '在籍',
        join_date: emp.join_date || '', age: emp.age || '', gender: emp.gender || '',
      }
      const { data: customData } = await supabase.from('employee_custom_data').select('field_name, field_value').eq('employee_id', id)
      for (const row of customData || []) base[row.field_name] = row.field_value
      setFormValues(base)
      setOriginalValues({ ...base })
      await fetchFamilyMembers()
    } catch (e) {
      console.error(e); alert('データ取得に失敗しました'); router.push('/dashboard/employees')
    } finally { setLoading(false) }
  }

  const fetchFamilyMembers = async () => {
    const { data } = await supabase.from('family_members').select('*').eq('employee_id', id).order('id')
    setFamilyMembers(data || [])
  }

  const handleChange = (fieldName: string, value: any) => {
    setFormValues(prev => {
      const updated = { ...prev, [fieldName]: value }
      // 生年月日→年齢 自動計算
      if (fieldName === 'birth_date' && value) {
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
    const { error } = await supabase.storage.from('employee-documents').upload(path, file, { upsert: true })
    if (error) return null
    const { data } = supabase.storage.from('employee-documents').getPublicUrl(path)
    return data.publicUrl
  }

  const handlePostalCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    const code = value.replace('-', '')
    if (code.length !== 7) return
    setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const addr = await fetchAddress(code)
    if (!addr) { setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'error' })); return }
    const catFields = fields.filter(f => f.category_id === field.category_id && f.field_name !== field.field_name)
    for (const f of catFields) { const val = resolveAddressField(f.field_name, addr); if (val !== null) handleChange(f.field_name, val) }
    setPostalLookupStatus(p => ({ ...p, [field.field_name]: 'ok' }))
  }

  const handleBankCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    if (value.length !== 4) return
    const sibs = fields.filter(f => f.category_id === field.category_id && f.field_type === 'text' && f.field_name !== field.field_name)
    if (!sibs.length) return
    setBankLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const name = await fetchBankName(value)
    if (name) { handleChange(sibs[0].field_name, name); setBankLookupStatus(p => ({ ...p, [field.field_name]: 'ok' })) }
    else setBankLookupStatus(p => ({ ...p, [field.field_name]: 'error' }))
  }

  const handleBranchCodeChange = async (field: FormField, value: string) => {
    handleChange(field.field_name, value)
    if (value.length !== 3) return
    const bankCodeField = fields.find(f => f.category_id === field.category_id && f.field_type === 'bank_code')
    const bankCode = bankCodeField ? (formValues[bankCodeField.field_name] || '') : ''
    const sibs = fields.filter(f => f.category_id === field.category_id && f.field_type === 'text' && f.field_name !== field.field_name)
    const branchNameField = sibs.find(f => f.field_name.toLowerCase().includes('branch')) || (sibs.length >= 2 ? sibs[1] : sibs[0])
    if (!branchNameField) return
    setBankLookupStatus(p => ({ ...p, [field.field_name]: 'loading' }))
    const name = await fetchBranchName(bankCode, value)
    if (name) { handleChange(branchNameField.field_name, name); setBankLookupStatus(p => ({ ...p, [field.field_name]: 'ok' })) }
    else setBankLookupStatus(p => ({ ...p, [field.field_name]: 'error' }))
  }

  const handleSubmit = async () => {
    if (!formValues.last_name || !formValues.first_name) { alert('姓と名を入力してください'); return }
    try {
      setSaving(true)
      const { error: empError } = await supabase.from('employees').update({
        last_name: formValues.last_name, first_name: formValues.first_name,
        name: `${formValues.last_name} ${formValues.first_name}`, email: formValues.email,
        department: formValues.department || '', department_code: formValues.department_code || '',
        position: formValues.position || '一般', employment_type: formValues.employment_type || '正社員',
        location: formValues.location || '東京', status: formValues.status || '在籍',
        join_date: formValues.join_date || '', age: formValues.age ? parseInt(formValues.age) : null, gender: formValues.gender || null,
      }).eq('id', id)
      if (empError) throw empError
      const fileFields = fields.filter(f => f.field_type === 'file' && fileObjects[f.field_name])
      for (const f of fileFields) { const url = await uploadFile(f.field_name, parseInt(id)); if (url) formValues[f.field_name] = url }
      const customFields = fields.filter(f => !FIXED_FIELDS.includes(f.field_name))
      if (customFields.length > 0) {
        const rowsRaw = customFields.filter(f => formValues[f.field_name] !== undefined && formValues[f.field_name] !== '').map(f => ({ employee_id: parseInt(id), field_name: f.field_name, field_value: String(formValues[f.field_name]) }))
        // field_name重複排除（form_fieldsに同名フィールドが複数ある場合の対策）
        const rowsMap = new Map(rowsRaw.map(r => [r.field_name, r]))
        const rows = Array.from(rowsMap.values())
        if (rows.length > 0) { const { error } = await supabase.from('employee_custom_data').upsert(rows, { onConflict: 'employee_id,field_name' }); if (error) throw error }
      }
      // ビジネスネームを保存（姓・名別々）
      const businessNameRows = [
        { employee_id: parseInt(id), field_name: 'business_last_name',  field_value: String(formValues['business_last_name']  || '') },
        { employee_id: parseInt(id), field_name: 'business_first_name', field_value: String(formValues['business_first_name'] || '') },
        { employee_id: parseInt(id), field_name: 'last_name_kana',  field_value: String(formValues['last_name_kana']  || '') },
        { employee_id: parseInt(id), field_name: 'first_name_kana', field_value: String(formValues['first_name_kana'] || '') },
        { employee_id: parseInt(id), field_name: 'business_last_name_kana',  field_value: String(formValues['business_last_name_kana']  || '') },
        { employee_id: parseInt(id), field_name: 'business_first_name_kana', field_value: String(formValues['business_first_name_kana'] || '') },
      ]
      await supabase.from('employee_custom_data').upsert(businessNameRows, { onConflict: 'employee_id,field_name' })
      // 緊急連絡先フィールドを保存（form_fieldsにないため個別に保存）
      const emergencyFieldNames = ['emergency_last_name', 'emergency_first_name', 'emergency_relationship', 'emergency_phone', 'emergency_postal_code', 'emergency_prefecture', 'emergency_city', 'emergency_street', 'emergency_building']
      const emergencyRows = emergencyFieldNames
        .filter(fn => formValues[fn] !== undefined && formValues[fn] !== '')
        .map(fn => ({ employee_id: parseInt(id), field_name: fn, field_value: String(formValues[fn]) }))
      if (emergencyRows.length > 0) {
        await supabase.from('employee_custom_data').upsert(emergencyRows, { onConflict: 'employee_id,field_name' })
      }
      // 変更ログ保存
      try {
        const { data: { user } } = await supabase.auth.getUser()
        const { data: adminData } = await supabase.from('employees').select('name').eq('auth_user_id', user?.id).single()
        const changedByName = adminData?.name || user?.email || '管理者'
        const allFieldLabels = { ...FIXED_FIELD_LABELS, ...Object.fromEntries(fields.map(f => [f.field_name, f.field_label])) }
        const logRows: any[] = []
        for (const [key, newVal] of Object.entries(formValues)) {
          if (key === 'name' || key === 'department_code') continue
          const oldStr = String(originalValues[key] ?? '')
          const newStr = String(newVal ?? '')
          if (oldStr !== newStr) logRows.push({
            employee_id: parseInt(id), changed_by_name: changedByName,
            field_name: key, field_label: allFieldLabels[key] || key,
            before_value: oldStr, after_value: newStr, change_type: 'update',
          })
        }
        if (logRows.length > 0) await supabase.from('employee_change_logs').insert(logRows)
        setOriginalValues({ ...formValues })
      } catch (logErr) { console.warn('変更ログ保存失敗:', logErr) }
      alert('従業員情報を更新しました')
      router.push(`/dashboard/employees/${id}`)
    } catch (e) { console.error(e); alert('従業員情報の更新に失敗しました') }
    finally { setSaving(false) }
  }

  // ===== 家族操作 =====
  const openAddFamily = () => {
    setEditingFamily(null)
    setRelationshipType('その他')
    setFamilyForm({
      relationship: '', last_name: '', first_name: '', last_name_kana: '', first_name_kana: '',
      birth_date: '', gender: '', phone: '', occupation: '', residence: '同居', family_code: '',
      disability_type: '', disability_grade: '', disability_cert_date: '', disability_cert_image_url: '',
      maternal_handbook_image_url: '',
      social_insurance_status: '扶養しない', annual_income: 0, monthly_income: 0,
      social_insurance_start_date: '', social_insurance_reason: '', social_insurance_end_date: '',
      tax_status: '扶養しない', annual_estimated_income: 0, tax_start_date: '', tax_reason: '', tax_end_date: '', social_insurance_deletion_reason: '', deletion_reason: '',
    })
    setShowFamilyForm(true)
  }

  const openEditFamily = (fam: FamilyMember) => {
    setEditingFamily(fam)
    setRelationshipType(fam.relationship === '配偶者' ? '配偶者' : 'その他')
    setFamilyForm({
      relationship: fam.relationship, last_name: fam.last_name || '', first_name: fam.first_name || '',
      last_name_kana: fam.last_name_kana || '', first_name_kana: fam.first_name_kana || '',
      birth_date: fam.birth_date || '', gender: fam.gender || '', phone: fam.phone || '',
      occupation: fam.occupation || '', residence: fam.residence || '同居', family_code: fam.family_code || '',
      disability_type: fam.disability_type || '', disability_grade: fam.disability_grade || '',
      disability_cert_date: fam.disability_cert_date || '', disability_cert_image_url: fam.disability_cert_image_url || '',
      maternal_handbook_image_url: fam.maternal_handbook_image_url || '',
      social_insurance_status: fam.social_insurance_status || '扶養しない',
      annual_income: fam.annual_income ?? 0, monthly_income: fam.monthly_income ?? 0,
      social_insurance_start_date: fam.social_insurance_start_date || '',
      social_insurance_reason: fam.social_insurance_reason || '',
      social_insurance_end_date: fam.social_insurance_end_date || '',
      tax_status: fam.tax_status || '扶養しない',
      annual_estimated_income: fam.annual_estimated_income ?? 0,
      tax_start_date: fam.tax_start_date || '', tax_reason: fam.tax_reason || '',
      tax_end_date: fam.tax_end_date || '',
      social_insurance_deletion_reason: fam.social_insurance_deletion_reason || '',
      deletion_reason: fam.deletion_reason || '',
    })
    setShowFamilyForm(true)
  }

  const handleSaveFamily = async () => {
    const rel = relationshipType === '配偶者' ? '配偶者' : familyForm.relationship
    if (!rel) { alert('続柄を選択してください'); return }
    if (!familyForm.last_name && !familyForm.first_name) { alert('氏名を入力してください'); return }
    if (!familyForm.gender) { alert('性別を選択してください'); return }
    if (!familyForm.birth_date) { alert('生年月日を入力してください'); return }
    setSavingFamily(true)
    try {
      const payload = {
        employee_id: Number(id), relationship: rel,
        last_name: familyForm.last_name, first_name: familyForm.first_name,
        last_name_kana: familyForm.last_name_kana, first_name_kana: familyForm.first_name_kana,
        name: `${familyForm.last_name} ${familyForm.first_name}`.trim(),
        birth_date: familyForm.birth_date || null, gender: familyForm.gender || null,
        phone: familyForm.phone || null, occupation: familyForm.occupation || null,
        residence: familyForm.residence || '同居', family_code: familyForm.family_code || null,
        disability_type: familyForm.disability_type || null, disability_grade: familyForm.disability_grade || null,
        disability_cert_date: familyForm.disability_cert_date || null,
        disability_cert_image_url: familyForm.disability_cert_image_url || null,
        maternal_handbook_image_url: familyForm.maternal_handbook_image_url || null,
        social_insurance_status: familyForm.social_insurance_status,
        annual_income: Number(familyForm.annual_income) || 0,
        monthly_income: Number(familyForm.monthly_income) || 0,
        social_insurance_start_date: familyForm.social_insurance_start_date || null,
        social_insurance_reason: familyForm.social_insurance_reason || null,
        social_insurance_end_date: familyForm.social_insurance_end_date || null,
        tax_status: familyForm.tax_status,
        annual_estimated_income: Number(familyForm.annual_estimated_income) || 0,
        tax_start_date: familyForm.tax_start_date || null,
        tax_reason: familyForm.tax_reason || null,
        tax_end_date: familyForm.tax_end_date || null,
        social_insurance_deletion_reason: familyForm.social_insurance_deletion_reason || null,
        deletion_reason: familyForm.deletion_reason || null,
        my_number_status: editingFamily?.my_number_status || 'pending',
      }
      if (editingFamily) { await supabase.from('family_members').update(payload).eq('id', editingFamily.id) }
      else { await supabase.from('family_members').insert(payload) }
      await fetchFamilyMembers()
      setShowFamilyForm(false)
    } catch (e) { console.error(e); alert('保存に失敗しました') }
    finally { setSavingFamily(false) }
  }

  const handleDeleteFamily = async (famId: number) => {
    try {
      await supabase.from('family_members').delete().eq('id', famId)
      await fetchFamilyMembers()
      setShowFamilyDeleteConfirm(null)
    } catch (e) { console.error(e); alert('削除に失敗しました') }
  }

  const getFamilyName = (fam: FamilyMember) => fam.last_name && fam.first_name ? `${fam.last_name} ${fam.first_name}` : fam.name || ''

  const scrollTo = (sectionId: string) => {
    setActiveSection(sectionId)
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const renderFieldInput = (field: FormField) => {
    if (FIXED_FIELDS.includes(field.field_name)) return null
    // 生年月日は基本情報セクションにハードコード表示するためスキップ
    if (field.field_name === 'birth_date') return null
    const val = formValues[field.field_name] ?? ''
    const bankStatus = bankLookupStatus[field.field_name]
    const postalStatus = postalLookupStatus[field.field_name]
    const preview = filePreviews[field.field_name]
    const fileObj = fileObjects[field.field_name]

    switch (field.field_type) {
      case 'file':
        return (
          <div>
            {val && !preview && (
              <div style={{ marginBottom: '1rem' }}>
                {val.match(/\.(jpg|jpeg|png|gif|webp)$/i)
                  ? <img src={val} alt="添付" style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '0.8rem', border: '2px solid #e5e7eb' }} />
                  : <a href={val} target="_blank" rel="noopener noreferrer" style={{ color: '#667eea', fontSize: '1.4rem' }}>📄 添付ファイルを開く</a>}
              </div>
            )}
            <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.8rem', border: '2px dashed #d1d5db', borderRadius: '1rem', padding: '2rem', cursor: 'pointer', background: preview ? '#f0fdf4' : '#fafafa' }}>
              <input type="file" accept="image/*,.pdf" onChange={e => handleFileChange(field, e.target.files?.[0] || null)} style={{ display: 'none' }} />
              {preview ? (
                <div style={{ textAlign: 'center' }}>
                  {fileObj?.type.startsWith('image/') ? <img src={preview} alt="プレビュー" style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '0.8rem', marginBottom: '0.8rem' }} /> : <div style={{ fontSize: '3rem' }}>📄</div>}
                  <p style={{ fontSize: '1.3rem', color: '#10b981', fontWeight: 'bold' }}>✓ {fileObj?.name}</p>
                </div>
              ) : <><span style={{ fontSize: '3rem' }}>📎</span><span style={{ fontSize: '1.4rem', color: '#6b7280', fontWeight: 'bold' }}>{val ? 'クリックしてファイルを変更' : 'クリックしてファイルを選択'}</span><span style={{ fontSize: '1.2rem', color: '#9ca3af' }}>画像・PDF対応</span></>}
            </label>
          </div>
        )
      case 'postal_code':
        return <div style={{ position: 'relative' }}><input type="text" value={val} maxLength={8} onChange={e => handlePostalCodeChange(field, e.target.value)} style={inputStyle} placeholder="例: 1000001" />{postalStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}{postalStatus === 'ok' && <span style={badgeStyle('#10b981')}>✓ 取得</span>}{postalStatus === 'error' && <span style={badgeStyle('#ef4444')}>未発見</span>}</div>
      case 'bank_code':
        return <div style={{ position: 'relative' }}><input type="text" value={val} maxLength={4} onChange={e => handleBankCodeChange(field, e.target.value)} style={inputStyle} placeholder="例: 0001" />{bankStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}{bankStatus === 'ok' && <span style={badgeStyle('#10b981')}>✓ 取得</span>}{bankStatus === 'error' && <span style={badgeStyle('#ef4444')}>未発見</span>}</div>
      case 'branch_code':
        return <div style={{ position: 'relative' }}><input type="text" value={val} maxLength={3} onChange={e => handleBranchCodeChange(field, e.target.value)} style={inputStyle} placeholder="例: 001" />{bankStatus === 'loading' && <span style={badgeStyle('#f59e0b')}>検索中…</span>}{bankStatus === 'ok' && <span style={badgeStyle('#10b981')}>✓ 取得</span>}{bankStatus === 'error' && <span style={badgeStyle('#ef4444')}>未発見</span>}</div>
      case 'select': {
        const opts = parseOptions(field.options)
        return <select value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle}><option value="">選択してください</option>{opts.map(o => <option key={o} value={o}>{o}</option>)}</select>
      }
      case 'date': return <input type="date" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} />
      case 'number': return <input type="number" value={val} onChange={e => handleChange(field.field_name, e.target.value)} style={inputStyle} placeholder={field.placeholder || ''} />
      case 'textarea': return <ImeTextarea value={val} onChange={v => handleChange(field.field_name, v)} style={{ ...inputStyle, minHeight: '100px', resize: 'vertical' }} placeholder={field.placeholder || ''} />
      case 'checkbox': return <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer' }}><input type="checkbox" checked={!!val} onChange={e => handleChange(field.field_name, e.target.checked)} style={{ width: '18px', height: '18px' }} /><span style={{ fontSize: '1.4rem' }}>{field.placeholder || field.field_label}</span></label>
      default: return <ImeInput type="text" value={val} onChange={v => handleChange(field.field_name, v)} style={inputStyle} placeholder={field.placeholder || ''} />
    }
  }

  // アクティブなフィールドがあるカテゴリのみ表示
  const categoriesWithFields = categories.filter(cat => fields.some(f => f.category_id === cat.id))

  // 固定セクション（基本情報・職務情報）と重複するカテゴリを除外し、全社員で統一
  const FIXED_SECTION_LABELS = new Set(['基本情報', '職務情報'])
  const navSections = [
    { id: 'basic', label: '基本情報' },
    { id: 'job', label: '職務情報' },
    ...categories
      .filter(c => !FIXED_SECTION_LABELS.has(c.category_label))
      .flatMap(c => {
        const catFields = fields.filter(f => f.category_id === c.id && !FIXED_FIELDS.includes(f.field_name))
        const hasCommute = catFields.some(f => (f.field_group || '').includes('通勤'))
        const hasNonCommute = catFields.some(f => !(f.field_group || '').includes('通勤'))
        const result: { id: string; label: string }[] = []
        if (hasNonCommute || !hasCommute) result.push({ id: `cat-${c.id}`, label: c.category_label })
        if (hasCommute) result.push({ id: `commute-${c.id}`, label: '通勤情報' })
        return result
      }),
  ]

  if (loading) return <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}><div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div></div>

  const ff = (key: string) => familyForm[key] ?? ''
  const setFF = (key: string, val: any) => setFamilyForm((p: any) => ({ ...p, [key]: val }))

  // ===== 家族フォーム全画面 =====
  if (showFamilyForm) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
        <div style={{ width: '300px', background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '2rem 1rem', flexShrink: 0, position: 'sticky', top: 0, height: '100vh', overflowY: 'auto' }}>
          <div style={{ marginBottom: '2.5rem', paddingBottom: '2rem', borderBottom: '2px solid rgba(255,255,255,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.8rem' }}>
            <img src="/ignis-logo.svg" alt="IGNIS" style={{ width: '44px', height: '55px', filter: 'drop-shadow(0 0 8px rgba(249,115,22,0.6))' }} />
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '0.2em' }}>IGNIS</div>
              <div style={{ fontSize: '0.9rem', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>HR SYSTEM</div>
            </div>
          </div>
          {['基本情報', '住所関連情報', '社会保険の扶養状況', '税法上の扶養状況', '障害者控除'].map(s => (
            <button key={s} onClick={() => document.getElementById(`fam-${s}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '1rem 1.5rem', marginBottom: '0.5rem', borderRadius: '1rem', border: 'none', background: 'rgba(255,255,255,0.1)', color: 'white', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>
              {s}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <button onClick={() => setShowFamilyForm(false)} style={{ background: 'none', border: 'none', color: '#667eea', fontSize: '1.4rem', cursor: 'pointer', fontWeight: 600 }}>
              ← 家族一覧に戻る
            </button>
          </div>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', marginBottom: '2.5rem' }}>
            {editingFamily ? '家族の編集' : '家族を追加'}
          </h1>

          {/* 基本情報 */}
          <div id="fam-基本情報" style={famSectionStyle}>
            <h2 style={famSectionTitleStyle}>基本情報</h2>

            {/* 続柄 */}
            <FamField label="続柄" required>
              <div style={{ display: 'flex', gap: '2rem', marginBottom: '1rem' }}>
                {(['配偶者', 'その他'] as const).map(t => (
                  <label key={t} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '1.5rem', cursor: 'pointer' }}>
                    <input type="radio" name="relType" checked={relationshipType === t} onChange={() => { setRelationshipType(t); if (t === '配偶者') setFF('relationship', '配偶者') }} />
                    {t === '配偶者' ? '配偶者' : '配偶者以外'}
                  </label>
                ))}
              </div>
              {relationshipType === 'その他' && (
                <select value={ff('relationship')} onChange={e => setFF('relationship', e.target.value)} style={inputStyle}>
                  <option value="">選択してください（長男・祖母・義父など）</option>
                  {RELATIONSHIPS_OTHER.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              )}
              {relationshipType === 'その他' && <p style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.5rem' }}>被保険者との続柄「長男」「祖母」「義父」などから選択します。</p>}
            </FamField>

            {/* 氏名 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <FamField label="姓" required><ImeInput type="text" value={ff('last_name')} onChange={v => setFF('last_name', v)} placeholder="山田" style={inputStyle} /></FamField>
              <FamField label="名" required><ImeInput type="text" value={ff('first_name')} onChange={v => setFF('first_name', v)} placeholder="花子" style={inputStyle} /></FamField>
              <FamField label="姓（ヨミガナ）"><ImeInput type="text" value={ff('last_name_kana')} onChange={v => setFF('last_name_kana', v)} placeholder="ヤマダ" style={inputStyle} /></FamField>
              <FamField label="名（ヨミガナ）"><ImeInput type="text" value={ff('first_name_kana')} onChange={v => setFF('first_name_kana', v)} placeholder="ハナコ" style={inputStyle} /></FamField>
            </div>

            {/* 生年月日・性別 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
              <FamField label="生年月日" required><input type="date" value={ff('birth_date')} onChange={e => setFF('birth_date', e.target.value)} style={inputStyle} /></FamField>
              <FamField label="性別" required>
                <div style={{ display: 'flex', gap: '2rem', paddingTop: '0.5rem' }}>
                  {['男性', '女性'].map(g => (
                    <label key={g} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '1.5rem', cursor: 'pointer' }}>
                      <input type="radio" name="gender" checked={ff('gender') === g} onChange={() => setFF('gender', g)} />{g}
                    </label>
                  ))}
                </div>
              </FamField>
            </div>

            {/* 電話・職業 */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
              <FamField label="電話番号"><ImeInput type="text" value={ff('phone')} onChange={v => setFF('phone', v)} placeholder="例: 090-0000-0000" style={inputStyle} /></FamField>
              <FamField label="職業">
                <ImeInput type="text" value={ff('occupation')} onChange={v => setFF('occupation', v)} placeholder="例: 無職、パート、小学2年生など" style={inputStyle} />
                <p style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.4rem' }}>「職業」にこだわらず、実態がわかるよう入力します。</p>
              </FamField>
            </div>

            {/* 母子手帳（配偶者以外のみ） */}
            {relationshipType === 'その他' && (
              <div style={{ marginTop: '1.5rem' }}>
                <FamField label="母子手帳の画像">
                  <MaternalHandbookUploader value={ff('maternal_handbook_image_url')} onChange={url => setFF('maternal_handbook_image_url', url)} employeeId={id} />
                  <p style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.4rem' }}>児童手当・育児休業給付金申請で使います。</p>
                </FamField>
              </div>
            )}

            {/* 家族コード */}
            <div style={{ marginTop: '1.5rem' }}>
              <FamField label="家族コード">
                <ImeInput type="text" value={ff('family_code')} onChange={v => setFF('family_code', v)} placeholder="例: 0123456789" style={inputStyle} maxLength={10} />
                <p style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.4rem' }}>他社システムとの連携で必要な場合、家族ごとの固有な値（IDやナンバー）を入力してください。</p>
              </FamField>
            </div>
          </div>

          {/* 住所関連情報 */}
          <div id="fam-住所関連情報" style={famSectionStyle}>
            <h2 style={famSectionTitleStyle}>住所関連情報</h2>
            <FamField label="同居・別居の別" required>
              <select value={ff('residence')} onChange={e => setFF('residence', e.target.value)} style={{ ...inputStyle, maxWidth: '300px' }}>
                {['同居', '別居'].map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </FamField>
          </div>

          {/* 社会保険の扶養状況 */}
          <div id="fam-社会保険の扶養状況" style={famSectionStyle}>
            <h2 style={famSectionTitleStyle}>社会保険の扶養状況</h2>
            <FamField label="社会保険の扶養状況" required>
              <p style={{ fontSize: '1.3rem', color: '#555', marginBottom: '1rem', lineHeight: 1.7 }}>
                社会保険が適用される扶養家族がいる場合に「扶養する」を選択し、必要事項を入力します。<br />
                適用されると、家族のマイナ保険証が利用可能になります。
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                {SOCIAL_INS_OPTIONS.map(o => (
                  <label key={o} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '1.5rem', cursor: 'pointer' }}>
                    <input type="radio" name="socialIns" checked={ff('social_insurance_status') === o} onChange={() => setFF('social_insurance_status', o)} />{o}
                  </label>
                ))}
              </div>
            </FamField>

            {ff('social_insurance_status') === '扶養する' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <FamField label="年間収入（扶養追加日〜）">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      <input type="number" value={ff('annual_income')} onChange={e => setFF('annual_income', e.target.value)} style={{ ...inputStyle, flex: 1 }} min={0} />
                      <span style={{ fontSize: '1.5rem', whiteSpace: 'nowrap' }}>円</span>
                    </div>
                  </FamField>
                  <FamField label="月間収入（扶養追加日〜）">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      <input type="number" value={ff('monthly_income')} onChange={e => setFF('monthly_income', e.target.value)} style={{ ...inputStyle, flex: 1 }} min={0} />
                      <span style={{ fontSize: '1.5rem', whiteSpace: 'nowrap' }}>円</span>
                    </div>
                  </FamField>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <FamField label="社会保険の被扶養者になった日">
                    <input type="date" value={ff('social_insurance_start_date')} onChange={e => setFF('social_insurance_start_date', e.target.value)} style={inputStyle} />
                    <p style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.4rem' }}>入社した場合：入社年月日 / 子が産まれた場合：子の生年月日 / 婚姻の場合：婚姻年月日</p>
                  </FamField>
                  <FamField label="社会保険の扶養に追加された理由">
                    <ImeInput type="text" value={ff('social_insurance_reason')} onChange={v => setFF('social_insurance_reason', v)} placeholder="例: 就職、婚姻、出生、離職、収入減少など" style={inputStyle} />
                  </FamField>
                </div>
              </div>
            )}
            <div style={{ marginTop: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <FamField label="社会保険の扶養から外れた日">
                <input type="date" value={ff('social_insurance_end_date')} onChange={e => setFF('social_insurance_end_date', e.target.value)} style={inputStyle} />
              </FamField>
              <FamField label="社会保険の扶養を外れた理由">
                <input type="text" value={ff('social_insurance_deletion_reason')} onChange={e => setFF('social_insurance_deletion_reason', e.target.value)} placeholder="例：就職により扶養対象外となった" style={inputStyle} />
              </FamField>
            </div>
          </div>

          {/* 税法上の扶養状況 */}
          <div id="fam-税法上の扶養状況" style={famSectionStyle}>
            <h2 style={famSectionTitleStyle}>税法上の扶養状況</h2>
            <FamField label="税法上の扶養状況" required>
              <p style={{ fontSize: '1.3rem', color: '#555', marginBottom: '1rem', lineHeight: 1.7 }}>
                税法上の扶養家族がいる場合に「扶養する」を選択し、必要事項を入力します。<br />
                適用されると、所得税や住民税が軽減される場合があります。
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                {TAX_OPTIONS.map(o => (
                  <label key={o} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '1.5rem', cursor: 'pointer' }}>
                    <input type="radio" name="taxStatus" checked={ff('tax_status') === o} onChange={() => setFF('tax_status', o)} />{o}
                  </label>
                ))}
              </div>
            </FamField>

            {ff('tax_status') !== '扶養しない' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1.5rem' }}>
                <FamField label="年間所得見積額（1月〜12月）">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', maxWidth: '400px' }}>
                    <input type="number" value={ff('annual_estimated_income')} onChange={e => setFF('annual_estimated_income', e.target.value)} style={{ ...inputStyle, flex: 1 }} min={0} />
                    <span style={{ fontSize: '1.5rem', whiteSpace: 'nowrap' }}>円</span>
                  </div>
                </FamField>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <FamField label="税法上の被扶養者になった日">
                    <input type="date" value={ff('tax_start_date')} onChange={e => setFF('tax_start_date', e.target.value)} style={inputStyle} />
                    <p style={{ fontSize: '1.2rem', color: '#666', marginTop: '0.4rem' }}>入社した場合：入社年月日 / 子が産まれた場合：子の生年月日 / 婚姻の場合：婚姻年月日</p>
                  </FamField>
                  <FamField label="税法上の扶養に追加された理由">
                    <ImeInput type="text" value={ff('tax_reason')} onChange={v => setFF('tax_reason', v)} placeholder="例: 就職、婚姻、出生、離職、収入減少など" style={inputStyle} />
                  </FamField>
                </div>
              </div>
            )}
            <div style={{ marginTop: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <FamField label="税法上の扶養から外れた日">
                <input type="date" value={ff('tax_end_date')} onChange={e => setFF('tax_end_date', e.target.value)} style={inputStyle} />
              </FamField>
              <FamField label="税法上の扶養を外れた理由">
                <input type="text" value={ff('deletion_reason')} onChange={e => setFF('deletion_reason', e.target.value)} placeholder="例：就職により扶養対象外となった" style={inputStyle} />
              </FamField>
            </div>
          </div>

          {/* 障害者控除 */}
          <div id="fam-障害者控除" style={famSectionStyle}>
            <h2 style={famSectionTitleStyle}>障害者控除</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <FamField label="障害者区分">
                <select value={ff('disability_type')} onChange={e => setFF('disability_type', e.target.value)} style={inputStyle}>
                  <option value="">選択してください</option>
                  {DISABILITY_CATEGORIES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </FamField>
              <FamField label="障害者手帳の種類">
                <select value={ff('disability_grade')} onChange={e => setFF('disability_grade', e.target.value)} style={inputStyle}>
                  <option value="">選択してください</option>
                  {DISABILITY_CERT_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </FamField>
              <FamField label="障害者手帳の交付年月日">
                <input type="date" value={ff('disability_cert_date')} onChange={e => setFF('disability_cert_date', e.target.value)} style={inputStyle} />
              </FamField>
              <FamField label="障害者手帳の画像">
                <DisabilityCertUploader value={ff('disability_cert_image_url')} onChange={url => setFF('disability_cert_image_url', url)} employeeId={id} />
              </FamField>
            </div>
          </div>

          {/* 保存ボタン */}
          <div style={{ display: 'flex', gap: '1rem', paddingBottom: '4rem' }}>
            <button onClick={handleSaveFamily} disabled={savingFamily}
              style={{ flex: 1, padding: '1.5rem', background: savingFamily ? '#9ca3af' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 700, cursor: savingFamily ? 'not-allowed' : 'pointer' }}>
              {savingFamily ? '保存中...' : '更新する'}
            </button>
            <button onClick={() => setShowFamilyForm(false)}
              style={{ padding: '1.5rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 700, cursor: 'pointer' }}>
              キャンセル
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      {/* 左サイドバー（基本情報タブのみナビ表示） */}
      <div style={{ width: '300px', background: 'linear-gradient(180deg, #667eea 0%, #764ba2 100%)', color: 'white', padding: '2rem 1rem', position: 'sticky', top: 0, height: '100vh', overflowY: 'auto', flexShrink: 0 }}>
        <div style={{ marginBottom: '2.5rem', paddingBottom: '2rem', borderBottom: '2px solid rgba(255,255,255,0.2)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.8rem' }}>
          <img src="/ignis-logo.svg" alt="IGNIS" style={{ width: '44px', height: '55px', filter: 'drop-shadow(0 0 8px rgba(249,115,22,0.6))' }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '0.2em' }}>IGNIS</div>
            <div style={{ fontSize: '0.9rem', letterSpacing: '0.4em', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>HR SYSTEM</div>
          </div>
        </div>
        {activeTab === 'info' && (
          <>
            <p style={{ fontSize: '1.2rem', color: 'rgba(255,255,255,0.6)', marginBottom: '0.8rem', paddingLeft: '0.5rem' }}>セクション</p>
            {navSections.map(s => (
              <button key={s.id} onClick={() => scrollTo(s.id)} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '1rem 1.5rem', marginBottom: '0.5rem', borderRadius: '1rem', border: 'none', background: activeSection === s.id ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)', color: 'white', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>
                {s.label}
              </button>
            ))}
          </>
        )}
        {activeTab === 'family' && (
          <p style={{ fontSize: '1.3rem', color: 'rgba(255,255,255,0.8)', padding: '1rem 1.5rem', fontWeight: 700 }}>家族情報</p>
        )}
      </div>

      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>従業員情報を編集</h1>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {activeTab === 'info' && (
              <button onClick={handleSubmit} disabled={saving} style={{ padding: '1rem 2rem', background: saving ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}>
                {saving ? '保存中...' : '✅ 更新する'}
              </button>
            )}
            <Link href={`/dashboard/employees/${id}`} style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold' }}>← 詳細に戻る</Link>
          </div>
        </div>

        {/* タブ切替 */}
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '2rem', background: 'white', padding: '0.8rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', width: 'fit-content' }}>
          {[
            { key: 'info', label: '基本情報' },
            { key: 'family', label: `家族情報 ${familyMembers.length > 0 ? `(${familyMembers.length})` : ''}` },
          ].map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key as any)}
              style={{ padding: '1rem 2.5rem', background: activeTab === tab.key ? 'linear-gradient(135deg, #374151 0%, #1f2937 100%)' : 'transparent', color: activeTab === tab.key ? 'white' : '#666', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }}>
              {tab.label}
            </button>
          ))}
        </div>

        {/* ===== 基本情報タブ ===== */}
        {activeTab === 'info' && (
          <>
            <section id="basic" style={sectionStyle}>
              <h2 style={sectionTitleStyle}>基本情報</h2>
              <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ flex: 1 }}><FieldWrapper label="姓" required><ImeInput type="text" value={formValues.last_name} onChange={v => handleChange('last_name', v)} style={inputStyle} placeholder="山田" /></FieldWrapper></div>
                <div style={{ flex: 1 }}><FieldWrapper label="名" required><ImeInput type="text" value={formValues.first_name} onChange={v => handleChange('first_name', v)} style={inputStyle} placeholder="太郎" /></FieldWrapper></div>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ flex: 1 }}><FieldWrapper label="姓（ヨミガナ）"><ImeInput type="text" value={formValues['last_name_kana'] || ''} onChange={v => handleChange('last_name_kana', v)} style={inputStyle} placeholder="ヤマダ" /></FieldWrapper></div>
                <div style={{ flex: 1 }}><FieldWrapper label="名（ヨミガナ）"><ImeInput type="text" value={formValues['first_name_kana'] || ''} onChange={v => handleChange('first_name_kana', v)} style={inputStyle} placeholder="タロウ" /></FieldWrapper></div>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ flex: 1 }}><FieldWrapper label="ビジネスネーム（姓）"><ImeInput type="text" value={formValues['business_last_name'] || ''} onChange={v => handleChange('business_last_name', v)} style={inputStyle} placeholder="例：鈴木" /></FieldWrapper></div>
                <div style={{ flex: 1 }}><FieldWrapper label="ビジネスネーム（名）"><ImeInput type="text" value={formValues['business_first_name'] || ''} onChange={v => handleChange('business_first_name', v)} style={inputStyle} placeholder="例：花子" /></FieldWrapper></div>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ flex: 1 }}><FieldWrapper label="ビジネスネーム（姓）ヨミガナ"><ImeInput type="text" value={formValues['business_last_name_kana'] || ''} onChange={v => handleChange('business_last_name_kana', v)} style={inputStyle} placeholder="例：スズキ" /></FieldWrapper></div>
                <div style={{ flex: 1 }}><FieldWrapper label="ビジネスネーム（名）ヨミガナ"><ImeInput type="text" value={formValues['business_first_name_kana'] || ''} onChange={v => handleChange('business_first_name_kana', v)} style={inputStyle} placeholder="例：ハナコ" /></FieldWrapper></div>
              </div>
              <div style={{ marginBottom: '1.5rem' }}>
                <FieldWrapper label="社員番号">
                  <ImeInput type="text" value={formValues['employee_number'] || ''} onChange={v => handleChange('employee_number', v)} style={inputStyle} placeholder="例：EMP-0001" />
                </FieldWrapper>
              </div>
              <FieldWrapper label="メールアドレス" required>
                <input type="email" value={formValues.email} onChange={e => handleChange('email', e.target.value)} style={inputStyle} placeholder="yamada@example.com" />
              </FieldWrapper>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1.5rem', marginTop: '1.5rem' }}>
                <FieldWrapper label="生年月日">
                  <input type="date" value={formValues.birth_date || ''} onChange={e => handleChange('birth_date', e.target.value)} style={inputStyle} />
                </FieldWrapper>
                {isFieldActive('age') && (
                  <FieldWrapper label={getFieldLabel('age', '年齢')}>
                    <div style={{ position: 'relative' }}>
                      <input type="number" value={formValues.age || ''}
                        readOnly={!!formValues.birth_date}
                        onChange={e => !formValues.birth_date && handleChange('age', e.target.value)}
                        style={{ ...inputStyle, background: formValues.birth_date ? '#f3f4f6' : 'white', paddingRight: formValues.birth_date ? '6rem' : undefined }} min="0" max="120" />
                      {formValues.birth_date && <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', fontSize: '1.1rem', color: '#10b981', fontWeight: 700 }}>自動計算</span>}
                    </div>
                  </FieldWrapper>
                )}
                {isFieldActive('gender') && (
                  <FieldWrapper label={getFieldLabel('gender', '性別')} required={getFieldRequired('gender', false)}>
                    <select value={formValues.gender || ''} onChange={e => handleChange('gender', e.target.value)} style={inputStyle}>
                      <option value="">選択してください</option>
                      {getFieldOptions('gender', ['男性', '女性', 'その他']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </FieldWrapper>
                )}
              </div>
            </section>

            <section id="job" style={sectionStyle}>
              <h2 style={sectionTitleStyle}>職務情報</h2>
              {isFieldActive('department') && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <FieldWrapper label={getFieldLabel('department', '部署')} required={getFieldRequired('department', false)}>
                    <DepartmentHierarchicalSelector value={formValues.department_code || ''} onChange={(code, fullName) => setFormValues(prev => ({ ...prev, department_code: code, department: fullName }))} />
                  </FieldWrapper>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                {isFieldActive('position') && (
                  <FieldWrapper label={getFieldLabel('position', '役職')} required={getFieldRequired('position', true)}>
                    <select value={formValues.position} onChange={e => handleChange('position', e.target.value)} style={inputStyle}>
                      {getFieldOptions('position', ['部長', '課長', '主任', '一般']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </FieldWrapper>
                )}
                {isFieldActive('employment_type') && (
                  <FieldWrapper label={getFieldLabel('employment_type', '雇用形態')} required={getFieldRequired('employment_type', true)}>
                    <select value={formValues.employment_type} onChange={e => handleChange('employment_type', e.target.value)} style={inputStyle}>
                      {getFieldOptions('employment_type', ['正社員', '契約社員', 'パート', 'アルバイト']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </FieldWrapper>
                )}
                {isFieldActive('location') && (
                  <FieldWrapper label={getFieldLabel('location', '勤務地')} required={getFieldRequired('location', true)}>
                    <select value={formValues.location} onChange={e => handleChange('location', e.target.value)} style={inputStyle}>
                      {getFieldOptions('location', ['東京', '大阪', '名古屋', '福岡']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </FieldWrapper>
                )}
                {isFieldActive('status') && (
                  <FieldWrapper label={getFieldLabel('status', 'ステータス')} required={getFieldRequired('status', true)}>
                    <select value={formValues.status} onChange={e => handleChange('status', e.target.value)} style={inputStyle}>
                      {getFieldOptions('status', ['在籍', '休職', '退職']).map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                  </FieldWrapper>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {isFieldActive('join_date') && (
                  <FieldWrapper label={getFieldLabel('join_date', '入社日')} required={getFieldRequired('join_date', true)}>
                    <input type="date" value={formValues.join_date} onChange={e => handleChange('join_date', e.target.value)} style={inputStyle} />
                  </FieldWrapper>
                )}
                {formValues.join_date && (
                  <FieldWrapper label="勤続年数">
                    <div style={{ ...inputStyle, background: '#f9fafb', color: '#6b7280', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {calcTenure(formValues.join_date)}
                      <span style={{ fontSize: '1.1rem', color: '#d1d5db' }}>（自動計算）</span>
                    </div>
                  </FieldWrapper>
                )}
              </div>
            </section>

            {categories.filter(c => !FIXED_SECTION_LABELS.has(c.category_label)).flatMap(category => {
              if (category.category_label === '緊急連絡先') {
                return [
                  <section key="emergency" id="emergency" style={sectionStyle}>
                    <h2 style={sectionTitleStyle}>緊急連絡先</h2>
                    <p style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1.5rem' }}>住所変更申請や緊急時の連絡先情報です。</p>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                      <FieldWrapper label="姓">
                        <ImeInput value={formValues.emergency_last_name || ''} onChange={v => handleChange('emergency_last_name', v)} style={inputStyle} placeholder="山田" />
                      </FieldWrapper>
                      <FieldWrapper label="名">
                        <ImeInput value={formValues.emergency_first_name || ''} onChange={v => handleChange('emergency_first_name', v)} style={inputStyle} placeholder="花子" />
                      </FieldWrapper>
                      <FieldWrapper label="続柄">
                        <ImeInput value={formValues.emergency_relationship || ''} onChange={v => handleChange('emergency_relationship', v)} style={inputStyle} placeholder="母" />
                      </FieldWrapper>
                      <FieldWrapper label="電話番号">
                        <input type="tel" inputMode="numeric" value={formValues.emergency_phone || ''} onChange={e => handleChange('emergency_phone', e.target.value)} style={inputStyle} placeholder="09012345678" />
                      </FieldWrapper>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                      <FieldWrapper label="郵便番号">
                        <input type="tel" inputMode="numeric" value={formValues.emergency_postal_code || ''} onChange={e => handleChange('emergency_postal_code', e.target.value)} style={inputStyle} placeholder="1234567" />
                      </FieldWrapper>
                      <FieldWrapper label="都道府県">
                        <ImeInput value={formValues.emergency_prefecture || ''} onChange={v => handleChange('emergency_prefecture', v)} style={inputStyle} placeholder="東京都" />
                      </FieldWrapper>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                      <FieldWrapper label="市区町村">
                        <ImeInput value={formValues.emergency_city || ''} onChange={v => handleChange('emergency_city', v)} style={inputStyle} placeholder="渋谷区" />
                      </FieldWrapper>
                      <FieldWrapper label="番地">
                        <ImeInput value={formValues.emergency_street || ''} onChange={v => handleChange('emergency_street', v)} style={inputStyle} placeholder="1-1-1" />
                      </FieldWrapper>
                      <FieldWrapper label="建物名・部屋番号">
                        <ImeInput value={formValues.emergency_building || ''} onChange={v => handleChange('emergency_building', v)} style={inputStyle} placeholder="○○マンション101" />
                      </FieldWrapper>
                    </div>
                  </section>
                ]
              }
              const catFields = fields.filter(f => f.category_id === category.id && !FIXED_FIELDS.includes(f.field_name))
              if (!catFields.length) return []
              const grouped = catFields.reduce((acc, f) => { const g = f.field_group || ''; if (!acc[g]) acc[g] = []; acc[g].push(f); return acc }, {} as Record<string, FormField[]>)
              Object.keys(grouped).forEach(g => grouped[g].sort((a, b) => a.order_index - b.order_index))
              const regularEntries = Object.entries(grouped).filter(([g]) => !g.includes('通勤'))
              const commuteEntries = Object.entries(grouped).filter(([g]) => g.includes('通勤'))
              const renderGroupFields = (groupFields: FormField[]) => (
                <div style={{ display: 'grid', gridTemplateColumns: groupFields.some(f => f.field_type === 'textarea' || f.field_type === 'file') ? '1fr' : '1fr 1fr', gap: '1.5rem' }}>
                  {groupFields.map(field => { const input = renderFieldInput(field); if (!input) return null; return <FieldWrapper key={field.id} label={field.field_label} required={field.required}>{input}</FieldWrapper> })}
                </div>
              )
              const sections = []
              if (regularEntries.length > 0 || commuteEntries.length === 0) {
                sections.push(
                  <section key={`cat-${category.id}`} id={`cat-${category.id}`} style={sectionStyle}>
                    <h2 style={sectionTitleStyle}>{category.category_label}</h2>
                    {category.description && <p style={{ fontSize: '1.4rem', color: '#666', marginBottom: '1.5rem' }}>{category.description}</p>}
                    {regularEntries.map(([group, groupFields]) => (
                      <div key={group} style={{ marginBottom: '2rem' }}>
                        {group && <h3 style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#667eea', marginBottom: '1.2rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e5e7eb' }}>{group}</h3>}
                        {renderGroupFields(groupFields)}
                      </div>
                    ))}
                  </section>
                )
              }
              if (commuteEntries.length > 0) {
                sections.push(
                  <section key={`commute-${category.id}`} id={`commute-${category.id}`} style={sectionStyle}>
                    <h2 style={sectionTitleStyle}>通勤情報</h2>
                    {commuteEntries.map(([group, groupFields]) => (
                      <div key={group} style={{ marginBottom: '2rem' }}>
                        {group && commuteEntries.length > 1 && <h3 style={{ fontSize: '1.6rem', fontWeight: 'bold', color: '#667eea', marginBottom: '1.2rem', paddingBottom: '0.5rem', borderBottom: '2px solid #e5e7eb' }}>{group}</h3>}
                        {renderGroupFields(groupFields)}
                      </div>
                    ))}
                  </section>
                )
              }
              return sections
            })}

            <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', paddingBottom: '4rem' }}>
              <button onClick={handleSubmit} disabled={saving} style={{ flex: 1, padding: '1.5rem', background: saving ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 'bold', cursor: saving ? 'not-allowed' : 'pointer' }}>
                {saving ? '保存中...' : '✅ 更新する'}
              </button>
              <Link href={`/dashboard/employees/${id}`} style={{ flex: 1, padding: '1.5rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', fontSize: '1.8rem', fontWeight: 'bold', textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>キャンセル</Link>
            </div>
          </>
        )}

        {/* ===== 家族情報タブ ===== */}
        {activeTab === 'family' && (
          <div style={{ background: 'white', padding: '3rem', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 'bold', color: '#333' }}>家族情報</h2>
              <button onClick={openAddFamily}
                style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
                ＋ 家族を追加
              </button>
            </div>

            {familyMembers.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '5rem', color: '#999' }}>
                <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>👨‍👩‍👧</div>
                <div style={{ fontSize: '1.6rem' }}>家族情報が登録されていません</div>
                <div style={{ fontSize: '1.4rem', marginTop: '0.5rem' }}>「家族を追加」ボタンから登録してください</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {familyMembers.map(fam => (
                  <div key={fam.id} style={{ padding: '2rem', background: '#f9fafb', borderRadius: '1.5rem', border: '1px solid #e5e7eb', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
                      <div style={{ width: '5rem', height: '5rem', borderRadius: '50%', background: 'linear-gradient(135deg, #667eea, #764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '2rem', fontWeight: 900 }}>
                        {getFamilyName(fam).charAt(0) || '？'}
                      </div>
                      <div>
                        <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#333' }}>{getFamilyName(fam)}</div>
                        <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.5rem' }}>
                          <span style={{ fontSize: '1.3rem', color: '#666' }}>続柄: <strong>{fam.relationship}</strong></span>
                          {fam.birth_date && <span style={{ fontSize: '1.3rem', color: '#666' }}>生年月日: <strong>{fam.birth_date}</strong></span>}
                        </div>
                      </div>
                      <span style={{ padding: '0.4rem 1.2rem', background: fam.my_number_status === 'registered' ? '#d1fae5' : '#fee2e2', color: fam.my_number_status === 'registered' ? '#065f46' : '#991b1b', borderRadius: '2rem', fontSize: '1.2rem', fontWeight: 700 }}>
                        マイナンバー: {fam.my_number_status === 'registered' ? '登録済み' : '未登録'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                      <button onClick={() => openEditFamily(fam)}
                        style={{ padding: '0.8rem 1.5rem', background: '#667eea', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 'bold', cursor: 'pointer' }}>✏️ 編集</button>
                      <button onClick={() => setShowFamilyDeleteConfirm(fam.id)}
                        style={{ padding: '0.8rem 1.5rem', background: '#fee2e2', color: '#ef4444', border: '2px solid #fca5a5', borderRadius: '0.8rem', fontSize: '1.3rem', fontWeight: 'bold', cursor: 'pointer' }}>🗑️</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 家族削除確認モーダル */}
      {showFamilyDeleteConfirm !== null && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: 'white', borderRadius: '1.5rem', padding: '3rem', maxWidth: '420px', width: '90%' }}>
            <h2 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>削除の確認</h2>
            <p style={{ fontSize: '1.5rem', marginBottom: '2rem', color: '#374151' }}>この家族情報を削除してもよろしいですか？<br /><span style={{ color: '#ef4444', fontSize: '1.3rem' }}>この操作は取り消せません。</span></p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={() => handleDeleteFamily(showFamilyDeleteConfirm)} style={{ flex: 1, padding: '1.2rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>削除する</button>
              <button onClick={() => setShowFamilyDeleteConfirm(null)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function FieldWrapper({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#333', marginBottom: '0.5rem' }}>
        {label} {required && <span style={{ color: '#ef4444' }}>*</span>}
      </label>
      {children}
    </div>
  )
}

function MaternalHandbookUploader({ value, onChange, employeeId }: { value: string; onChange: (url: string) => void; employeeId: string }) {
  const [uploading, setUploading] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = async (file: File) => {
    setUploading(true)
    try {
      const ext = file.name.split('.').pop()
      const path = `family/${employeeId}/maternal_handbook_${Date.now()}.${ext}`
      const { error } = await supabase.storage.from('employee-documents').upload(path, file, { upsert: true })
      if (error) throw error
      const { data } = supabase.storage.from('employee-documents').getPublicUrl(path)
      onChange(data.publicUrl)
      const reader = new FileReader()
      reader.onload = e => setPreview(e.target?.result as string)
      reader.readAsDataURL(file)
    } catch (e) { console.error(e); alert('アップロードに失敗しました') }
    finally { setUploading(false) }
  }

  const displayUrl = preview || value
  const isImage = displayUrl && (displayUrl.match(/\.(jpg|jpeg|png|gif|webp)(\?|$)/i) || preview)

  return (
    <div>
      <input ref={fileRef} type="file" accept="image/*,.pdf" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} style={{ display: 'none' }} />
      {displayUrl && (
        <div style={{ position: 'relative', display: 'inline-block', marginBottom: '1rem', maxWidth: '100%' }}>
          {isImage
            ? <img src={displayUrl} alt="母子手帳" style={{ maxWidth: '100%', maxHeight: '250px', borderRadius: '0.8rem', border: '1px solid #e5e7eb', display: 'block', objectFit: 'contain' }} />
            : <div style={{ padding: '2rem', background: '#f3f4f6', borderRadius: '0.8rem', fontSize: '3rem', textAlign: 'center' }}>📄<p style={{ fontSize: '1.2rem', color: '#6b7280', marginTop: '0.5rem' }}>PDFファイル</p></div>}
          <button
            type="button"
            onClick={e => { e.stopPropagation(); setPreview(null); onChange('') }}
            style={{ position: 'absolute', top: '-0.8rem', right: '-0.8rem', background: '#ef4444', color: 'white', border: '2px solid white', borderRadius: '50%', width: '2.6rem', height: '2.6rem', fontSize: '1.4rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', boxShadow: '0 2px 6px rgba(0,0,0,0.2)', lineHeight: 1 }}
          >×</button>
        </div>
      )}
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '1rem 1.5rem', border: '2px dashed #d1d5db', borderRadius: '1rem', cursor: 'pointer', background: '#fafafa', fontSize: '1.4rem', color: '#6b7280', fontWeight: 600 }}
      >
        <span>📎</span>
        <span>{uploading ? 'アップロード中...' : displayUrl ? 'クリックして差し替え' : 'クリックしてファイルを選択'}</span>
      </button>
      <p style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.4rem' }}>画像・PDF対応</p>
    </div>
  )
}

function DisabilityCertUploader({ value, onChange, employeeId }: { value: string; onChange: (url: string) => void; employeeId: string }) {
  const [uploading, setUploading] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleFile = async (file: File) => {
    setUploading(true)
    try {
      const ext = file.name.split('.').pop()
      const path = `family/${employeeId}/disability_cert_${Date.now()}.${ext}`
      const { error } = await supabase.storage.from('employee-documents').upload(path, file, { upsert: true })
      if (error) throw error
      const { data } = supabase.storage.from('employee-documents').getPublicUrl(path)
      onChange(data.publicUrl)
      const reader = new FileReader()
      reader.onload = e => setPreview(e.target?.result as string)
      reader.readAsDataURL(file)
    } catch (e) { console.error(e); alert('アップロードに失敗しました') }
    finally { setUploading(false) }
  }

  const displayUrl = preview || value
  const isImage = displayUrl && (displayUrl.match(/\.(jpg|jpeg|png|gif|webp)(\?|$)/i) || preview)

  return (
    <div>
      <input ref={fileRef} type="file" accept="image/*,.pdf" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} style={{ display: 'none' }} />
      {displayUrl && (
        <div style={{ position: 'relative', display: 'inline-block', marginBottom: '1rem', maxWidth: '100%' }}>
          {isImage
            ? <img src={displayUrl} alt="障害者手帳" style={{ maxWidth: '100%', maxHeight: '250px', borderRadius: '0.8rem', border: '1px solid #e5e7eb', display: 'block', objectFit: 'contain' }} />
            : <div style={{ padding: '2rem', background: '#f3f4f6', borderRadius: '0.8rem', fontSize: '3rem', textAlign: 'center' }}>📄<p style={{ fontSize: '1.2rem', color: '#6b7280', marginTop: '0.5rem' }}>PDFファイル</p></div>}
          <button
            type="button"
            onClick={e => { e.stopPropagation(); setPreview(null); onChange('') }}
            style={{ position: 'absolute', top: '-0.8rem', right: '-0.8rem', background: '#ef4444', color: 'white', border: '2px solid white', borderRadius: '50%', width: '2.6rem', height: '2.6rem', fontSize: '1.4rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', boxShadow: '0 2px 6px rgba(0,0,0,0.2)', lineHeight: 1 }}
          >×</button>
        </div>
      )}
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', padding: '1rem 1.5rem', border: '2px dashed #d1d5db', borderRadius: '1rem', cursor: 'pointer', background: '#fafafa', fontSize: '1.4rem', color: '#6b7280', fontWeight: 600 }}
      >
        <span>📎</span>
        <span>{uploading ? 'アップロード中...' : displayUrl ? 'クリックして差し替え' : 'クリックしてファイルを選択'}</span>
      </button>
      <p style={{ fontSize: '1.2rem', color: '#9ca3af', marginTop: '0.4rem' }}>画像・PDF対応</p>
    </div>
  )
}

function FamField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: '1.8rem' }}>
      <label style={{ display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#333', marginBottom: '0.6rem' }}>
        {label}{required && <span style={{ marginLeft: '0.5rem', background: '#f97316', color: 'white', fontSize: '1.1rem', padding: '0.1rem 0.5rem', borderRadius: '0.3rem', fontWeight: 700 }}>必須</span>}
      </label>
      {children}
    </div>
  )
}

const badgeStyle = (color: string): React.CSSProperties => ({ position: 'absolute', right: '0.8rem', top: '50%', transform: 'translateY(-50%)', background: color, color: 'white', fontSize: '1.1rem', fontWeight: 'bold', padding: '0.2rem 0.6rem', borderRadius: '0.4rem', whiteSpace: 'nowrap' })
const sectionStyle: React.CSSProperties = { background: 'white', padding: '2.5rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }
const sectionTitleStyle: React.CSSProperties = { fontSize: '2rem', fontWeight: 'bold', color: '#333', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }
const famSectionStyle: React.CSSProperties = { background: 'white', padding: '2.5rem', borderRadius: '1.5rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', scrollMarginTop: '2rem' }
const famSectionTitleStyle: React.CSSProperties = { fontSize: '1.8rem', fontWeight: 'bold', color: '#333', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '2px solid #e5e7eb' }
const inputStyle: React.CSSProperties = { width: '100%', padding: '1rem 1.2rem', fontSize: '1.5rem', border: '1px solid #d1d5db', borderRadius: '0.5rem', outline: 'none', boxSizing: 'border-box', background: 'white' }
const labelStyle: React.CSSProperties = { display: 'block', fontSize: '1.4rem', fontWeight: 600, color: '#333', marginBottom: '0.5rem' }