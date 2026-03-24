'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'

interface Employee {
  id: number
  name: string
  last_name?: string
  first_name?: string
  email?: string
  department?: string
}

interface MyNumber {
  id: number
  employee_id: number
  my_number?: string
  identity_doc_url?: string
  number_doc_url?: string
  status: string
  registered_at?: string
  purpose_health_insurance?: boolean
  purpose_employment_insurance?: boolean
  purpose_pension_third?: boolean
  purpose_withholding_tax?: boolean
  purpose_financial?: boolean
}

interface FamilyMember {
  id: number
  employee_id: number
  relationship: string
  last_name?: string
  first_name?: string
  name?: string
  birth_date?: string
  my_number?: string
  identity_doc_url?: string
  number_doc_url?: string
  my_number_status: string
  purpose_health_insurance?: boolean
  purpose_employment_insurance?: boolean
  purpose_pension_third?: boolean
  purpose_withholding_tax?: boolean
  purpose_financial?: boolean
}

interface DocForm {
  my_number: string
  identity_doc: File | null
  identity_doc_url: string
  number_doc: File | null
  number_doc_url: string
}

type RequestTarget =
  | { kind: 'employee'; employee: Employee }
  | { kind: 'family'; employee: Employee; family: FamilyMember }

export default function MyNumberPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [myNumbers, setMyNumbers] = useState<MyNumber[]>([])
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('すべて')

  const [showRegisterModal, setShowRegisterModal] = useState(false)
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [regForm, setRegForm] = useState<DocForm>({ my_number: '', identity_doc: null, identity_doc_url: '', number_doc: null, number_doc_url: '' })
  const [saving, setSaving] = useState(false)

  const [showFamilyModal, setShowFamilyModal] = useState(false)
  const [selectedFamily, setSelectedFamily] = useState<FamilyMember | null>(null)
  const [famForm, setFamForm] = useState<DocForm>({ my_number: '', identity_doc: null, identity_doc_url: '', number_doc: null, number_doc_url: '' })

  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [passwordInput, setPasswordInput] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [revealTarget, setRevealTarget] = useState<{ type: 'employee' | 'family'; id: number } | null>(null)
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set())

  const [showRequestModal, setShowRequestModal] = useState(false)
  const [requestTarget, setRequestTarget] = useState<RequestTarget | null>(null)
  const [requestMessage, setRequestMessage] = useState('')
  const [requestSending, setRequestSending] = useState(false)

  const PURPOSES = [
    { key: 'purpose_health_insurance', label: '健康保険・厚生年金保険関係届出事務' },
    { key: 'purpose_employment_insurance', label: '雇用保険関係届出事務' },
    { key: 'purpose_pension_third', label: '国民年金第3号被保険者関係届出事務' },
    { key: 'purpose_withholding_tax', label: '源泉徴収に関する事務' },
    { key: 'purpose_financial', label: '持株会の金融商品取引に関する法定書類の作成・提供事務' },
  ]
  const [selectedPurposes, setSelectedPurposes] = useState<Record<string, boolean>>({
    purpose_health_insurance: false,
    purpose_employment_insurance: false,
    purpose_pension_third: false,
    purpose_withholding_tax: false,
    purpose_financial: false,
  })
  const togglePurpose = (key: string) =>
    setSelectedPurposes(p => ({ ...p, [key]: !p[key] }))

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [{ data: emps }, { data: mns }, { data: fams }] = await Promise.all([
        supabase.from('employees').select('id, name, last_name, first_name, email, department').eq('status', '在籍').order('id'),
        supabase.from('my_numbers').select('*'),
        supabase.from('family_members').select('*'),
      ])
      setEmployees(emps || [])
      setMyNumbers(mns || [])
      setFamilyMembers(fams || [])
    } catch (e) { console.error(e) }
    finally { setLoading(false) }
  }

  const getName = (emp: Employee) =>
    emp.last_name && emp.first_name ? `${emp.last_name} ${emp.first_name}` : emp.name
  const getFamilyName = (f: FamilyMember) =>
    f.last_name && f.first_name ? `${f.last_name} ${f.first_name}` : f.name || ''
  const getMyNumber = (empId: number) => myNumbers.find(m => m.employee_id === empId)
  const getFamilies = (empId: number) => familyMembers.filter(f => f.employee_id === empId)

  const getOverallStatus = (emp: Employee) => {
    const mn = getMyNumber(emp.id)
    if (!mn) return '未登録'
    if (mn.status === 'registered') return '登録済'
    if (mn.status === 'pending') return '依頼中'
    return '未登録'
  }

  const filteredEmployees = employees.filter(emp => {
    const matchSearch = getName(emp).includes(searchTerm) || (emp.department || '').includes(searchTerm)
    const status = getOverallStatus(emp)
    const matchStatus = filterStatus === 'すべて' || status === filterStatus
    return matchSearch && matchStatus
  })

  const uploadFile = async (file: File, path: string) => {
    const { data, error } = await supabase.storage.from('mynumber-documents').upload(path, file, { upsert: true })
    if (error) throw error
    return data.path
  }

  const deleteFile = async (path: string) => {
    await supabase.storage.from('mynumber-documents').remove([path])
  }

  const handleViewDoc = async (url: string) => {
    const { data } = await supabase.storage.from('mynumber-documents').createSignedUrl(url, 60)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank')
    else alert('ファイルを開けませんでした')
  }

  const openRegisterModal = (emp: Employee) => {
    const mn = getMyNumber(emp.id)
    setSelectedEmployee(emp)
    setRegForm({ my_number: mn?.my_number || '', identity_doc: null, identity_doc_url: mn?.identity_doc_url || '', number_doc: null, number_doc_url: mn?.number_doc_url || '' })
    setShowRegisterModal(true)
  }

  const handleSaveEmployee = async () => {
    if (!selectedEmployee) return
    if (regForm.my_number && regForm.my_number.length !== 12) { alert('マイナンバーは12桁で入力してください'); return }
    setSaving(true)
    try {
      let identity_doc_url = regForm.identity_doc_url
      let number_doc_url = regForm.number_doc_url
      if (regForm.identity_doc) identity_doc_url = await uploadFile(regForm.identity_doc, `${selectedEmployee.id}/identity_${Date.now()}`)
      if (regForm.number_doc) number_doc_url = await uploadFile(regForm.number_doc, `${selectedEmployee.id}/number_${Date.now()}`)
      const existing = getMyNumber(selectedEmployee.id)
      const newNumber = regForm.my_number
      const isRegistered = newNumber.length === 12
      const payload = { employee_id: selectedEmployee.id, my_number: newNumber, status: isRegistered ? 'registered' : 'pending', registered_at: isRegistered ? new Date().toISOString() : null, updated_at: new Date().toISOString(), identity_doc_url, number_doc_url }
      if (existing) { await supabase.from('my_numbers').update(payload).eq('id', existing.id) }
      else { await supabase.from('my_numbers').insert(payload) }
      await fetchAll()
      setShowRegisterModal(false)
      alert('保存しました')
    } catch (e) { console.error(e); alert('保存に失敗しました') }
    finally { setSaving(false) }
  }

  const handleDeleteEmpDoc = async (docType: 'identity' | 'number') => {
    if (!selectedEmployee || !confirm('この書類を削除しますか？')) return
    const mn = getMyNumber(selectedEmployee.id)
    if (!mn) return
    const url = docType === 'identity' ? mn.identity_doc_url : mn.number_doc_url
    if (url) await deleteFile(url)
    const update = docType === 'identity' ? { identity_doc_url: '' } : { number_doc_url: '' }
    await supabase.from('my_numbers').update(update).eq('id', mn.id)
    await fetchAll()
    setRegForm(p => docType === 'identity' ? { ...p, identity_doc_url: '' } : { ...p, number_doc_url: '' })
  }

  const openFamilyModal = (fam: FamilyMember) => {
    setSelectedFamily(fam)
    setFamForm({ my_number: fam.my_number || '', identity_doc: null, identity_doc_url: fam.identity_doc_url || '', number_doc: null, number_doc_url: fam.number_doc_url || '' })
    setShowFamilyModal(true)
  }

  const handleSaveFamily = async () => {
    if (!selectedFamily) return
    if (famForm.my_number && famForm.my_number.length !== 12) { alert('マイナンバーは12桁で入力してください'); return }
    setSaving(true)
    try {
      let identity_doc_url = famForm.identity_doc_url
      let number_doc_url = famForm.number_doc_url
      if (famForm.identity_doc) identity_doc_url = await uploadFile(famForm.identity_doc, `family_${selectedFamily.id}/identity_${Date.now()}`)
      if (famForm.number_doc) number_doc_url = await uploadFile(famForm.number_doc, `family_${selectedFamily.id}/number_${Date.now()}`)
      await supabase.from('family_members').update({ my_number: famForm.my_number, my_number_status: famForm.my_number.length === 12 ? 'registered' : 'pending', identity_doc_url, number_doc_url, updated_at: new Date().toISOString() }).eq('id', selectedFamily.id)
      await fetchAll()
      setShowFamilyModal(false)
      alert('保存しました')
    } catch (e) { console.error(e); alert('保存に失敗しました') }
    finally { setSaving(false) }
  }

  const handleDeleteFamDoc = async (docType: 'identity' | 'number') => {
    if (!selectedFamily || !confirm('この書類を削除しますか？')) return
    const url = docType === 'identity' ? selectedFamily.identity_doc_url : selectedFamily.number_doc_url
    if (url) await deleteFile(url)
    const update = docType === 'identity' ? { identity_doc_url: '' } : { number_doc_url: '' }
    await supabase.from('family_members').update(update).eq('id', selectedFamily.id)
    await fetchAll()
    setFamForm(p => docType === 'identity' ? { ...p, identity_doc_url: '' } : { ...p, number_doc_url: '' })
  }

  const handleReveal = (type: 'employee' | 'family', id: number) => {
    setRevealTarget({ type, id })
    setPasswordInput('')
    setPasswordError('')
    setShowPasswordModal(true)
  }

  const handlePasswordSubmit = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user?.email) { setPasswordError('ユーザー情報が取得できません'); return }
      const { error } = await supabase.auth.signInWithPassword({ email: user.email, password: passwordInput })
      if (error) { setPasswordError('パスワードが正しくありません'); return }
      if (revealTarget) {
        const key = `${revealTarget.type}_${revealTarget.id}`
        setRevealedIds(prev => new Set([...prev, key]))
      }
      setShowPasswordModal(false)
      setPasswordInput('')
    } catch { setPasswordError('認証に失敗しました') }
  }

  const isRevealed = (type: 'employee' | 'family', id: number) => revealedIds.has(`${type}_${id}`)

  const openRequestModal = (target: RequestTarget) => {
    setRequestTarget(target)
    const empName = getName(target.employee)
    if (target.kind === 'employee') {
      setRequestMessage(`${empName}様\n\nお世話になっております。\nマイナンバーの提出をお願いいたします。\n\n提出期限：\n\nご不明な点がございましたらご連絡ください。`)
    } else {
      const famName = getFamilyName(target.family)
      setRequestMessage(`${empName}様\n\nお世話になっております。\n${target.family.relationship}（${famName}様）のマイナンバーの提出をお願いいたします。\n\n提出期限：\n\nご不明な点がございましたらご連絡ください。`)
    }
    // 既存の利用目的を読み込む
    if (target.kind === 'employee') {
      const mn = getMyNumber(target.employee.id)
      setSelectedPurposes({
        purpose_health_insurance: mn?.purpose_health_insurance ?? false,
        purpose_employment_insurance: mn?.purpose_employment_insurance ?? false,
        purpose_pension_third: mn?.purpose_pension_third ?? false,
        purpose_withholding_tax: mn?.purpose_withholding_tax ?? false,
        purpose_financial: mn?.purpose_financial ?? false,
      })
    } else {
      const fam = target.family
      setSelectedPurposes({
        purpose_health_insurance: fam?.purpose_health_insurance ?? false,
        purpose_employment_insurance: fam?.purpose_employment_insurance ?? false,
        purpose_pension_third: fam?.purpose_pension_third ?? false,
        purpose_withholding_tax: fam?.purpose_withholding_tax ?? false,
        purpose_financial: fam?.purpose_financial ?? false,
      })
    }
    setShowRequestModal(true)
  }

  const handleSendRequest = async () => {
    if (!requestTarget) return
    const emp = requestTarget.employee
    if (!emp.email) { alert('この従業員にメールアドレスが登録されていません'); return }
    const anyPurpose = Object.values(selectedPurposes).some(Boolean)
    if (!anyPurpose) { alert('利用目的を1つ以上選択してください'); return }
    setRequestSending(true)
    try {
      // 利用目的をDBに保存
      if (requestTarget.kind === 'family') {
        await supabase.from('family_members').update(selectedPurposes).eq('id', requestTarget.family.id)
      } else {
        const mn = getMyNumber(emp.id)
        if (mn) {
          await supabase.from('my_numbers').update(selectedPurposes).eq('id', mn.id)
        } else {
          await supabase.from('my_numbers').insert({ employee_id: emp.id, status: 'pending', ...selectedPurposes })
        }
      }

      const tokenRes = await fetch('/api/create-mynumber-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: emp.id,
          family_member_id: requestTarget.kind === 'family' ? requestTarget.family.id : null,
        }),
      })
      const { token, error: tokenErr } = await tokenRes.json()
      if (!tokenRes.ok || !token) throw new Error(tokenErr || 'トークン生成失敗')

      const mailRes = await fetch('/api/send-mynumber-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emp.email, name: getName(emp), message: requestMessage, token }),
      })
      if (!mailRes.ok) throw new Error('メール送信失敗')

      await supabase.from('my_number_requests').insert({ employee_id: emp.id, status: 'pending' })
      await fetchAll()
      setShowRequestModal(false)
      const label = requestTarget.kind === 'family'
        ? `${getName(emp)}さん（${requestTarget.family.relationship}：${getFamilyName(requestTarget.family)}分）`
        : `${getName(emp)}さん`
      alert(`${label}に提出依頼メールを送信しました`)
    } catch (e) { console.error(e); alert('送信に失敗しました') }
    finally { setRequestSending(false) }
  }

  const registeredCount = employees.filter(e => getOverallStatus(e) === '登録済').length
  const inProgressCount = employees.filter(e => getOverallStatus(e) === '依頼中').length
  const unregisteredCount = employees.filter(e => getOverallStatus(e) === '未登録').length
  const sc = (s: string) => s === '登録済' ? { bg: '#d1fae5', color: '#065f46' } : s === '依頼中' ? { bg: '#dbeafe', color: '#1e40af' } : { bg: '#fee2e2', color: '#991b1b' }

  const DocUploadField = ({ label, desc, file, fileUrl, onFile, onView, onDelete }: { label: string; desc: string; file: File | null; fileUrl: string; onFile: (f: File | null) => void; onView: () => void; onDelete: () => void }) => (
    <div style={{ background: '#f9fafb', borderRadius: '1.5rem', padding: '2rem' }}>
      <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem', color: '#333' }}>{label}</label>
      <p style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1.5rem' }}>{desc}</p>
      {fileUrl && !file && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: '#ecfdf5', borderRadius: '0.8rem', marginBottom: '1rem' }}>
          <span style={{ fontSize: '1.3rem', color: '#065f46', flex: 1 }}>📎 アップロード済み</span>
          <button onClick={onView} style={{ padding: '0.5rem 1rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>👁 閲覧</button>
          <button onClick={onDelete} style={{ padding: '0.5rem 1rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>🗑 削除</button>
        </div>
      )}
      {file ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: '#eff6ff', borderRadius: '0.8rem' }}>
          <span style={{ fontSize: '1.3rem', color: '#1d4ed8', flex: 1 }}>✅ {file.name}</span>
          <button onClick={() => onFile(null)} style={{ padding: '0.5rem 1rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>✕ 取消</button>
        </div>
      ) : (
        <label style={{ display: 'block', padding: '1.2rem', border: '2px dashed #d1d5db', borderRadius: '0.8rem', textAlign: 'center', cursor: 'pointer', fontSize: '1.3rem', color: '#6b7280' }}>
          📁 ファイルを選択（PDF・画像）
          <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={e => onFile(e.target.files?.[0] || null)} />
        </label>
      )}
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0 }}>
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>🔒 マイナンバー管理</h1>
          <p style={{ fontSize: '1.4rem', color: '#ef4444', marginTop: '0.5rem' }}>⚠️ 特定個人情報 - 取扱注意</p>
        </div>

        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '1.5rem', padding: '2rem', marginBottom: '3rem' }}>
          <p style={{ fontSize: '1.4rem', color: '#991b1b', fontWeight: 600 }}>⚠️ セキュリティ上の注意事項</p>
          <ul style={{ fontSize: '1.3rem', color: '#7f1d1d', marginTop: '0.5rem', paddingLeft: '2rem' }}>
            <li>マイナンバーは特定個人情報として厳格に管理されています</li>
            <li>閲覧・更新はすべてアクセスログに記録されます</li>
            <li>必要最小限の範囲でのみ取り扱ってください</li>
          </ul>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2rem', marginBottom: '3rem' }}>
          {[
            { icon: '👥', label: '総従業員数', value: employees.length, color: '#667eea' },
            { icon: '✅', label: '登録済', value: registeredCount, color: '#10b981' },
            { icon: '📨', label: '依頼中', value: inProgressCount, color: '#3b82f6' },
            { icon: '❌', label: '未登録', value: unregisteredCount, color: '#ef4444' },
          ].map(s => (
            <div key={s.label} style={{ background: 'white', padding: '2rem', borderRadius: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', textAlign: 'center' }}>
              <div style={{ fontSize: '2.5rem' }}>{s.icon}</div>
              <div style={{ fontSize: '1.3rem', color: '#999', fontWeight: 600, margin: '0.5rem 0' }}>{s.label}</div>
              <div style={{ fontSize: '2.8rem', fontWeight: 900, color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>

        <div style={{ background: 'white', padding: '2rem', borderRadius: '1.5rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', gap: '1.5rem' }}>
          <input type="text" placeholder="従業員名または部署で検索" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            style={{ flex: 1, padding: '1.2rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none' }} />
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
            style={{ padding: '1.2rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', cursor: 'pointer' }}>
            <option>すべて</option><option>登録済</option><option>依頼中</option><option>未登録</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '5rem', color: '#999', fontSize: '1.8rem' }}>読み込み中...</div>
        ) : filteredEmployees.map(emp => {
          const mn = getMyNumber(emp.id)
          const isReg = mn?.status === 'registered'
          const fams = getFamilies(emp.id)
          const overall = getOverallStatus(emp)
          const { bg, color } = sc(overall)

          return (
            <div key={emp.id} style={{ background: 'white', borderRadius: '1.5rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
              <div style={{ padding: '2rem 2.5rem', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                  <div style={{ width: '5rem', height: '5rem', borderRadius: '50%', background: 'linear-gradient(135deg, #667eea, #764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '2rem', fontWeight: 900 }}>
                    {getName(emp).charAt(0)}
                  </div>
                  <div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#333' }}>{getName(emp)}</div>
                    <div style={{ fontSize: '1.3rem', color: '#999' }}>{emp.department || '部署未設定'}</div>
                  </div>
                  <span style={{ padding: '0.5rem 1.5rem', background: bg, color, borderRadius: '2rem', fontSize: '1.3rem', fontWeight: 700 }}>{overall}</span>
                </div>
                <div />
              </div>

              <div style={{ padding: '0.8rem 2.5rem', background: '#f8fafc', display: 'grid', gridTemplateColumns: '2fr 2fr 1fr 1fr 1fr', gap: '1rem', borderBottom: '1px solid #f3f4f6' }}>
                {['対象者', 'マイナンバー', '身元確認書類', '番号確認書類', 'ステータス'].map(h => (
                  <span key={h} style={{ fontSize: '1.2rem', color: '#999', fontWeight: 700 }}>{h}</span>
                ))}
              </div>

              <div style={{ padding: '1.5rem 2.5rem', borderBottom: fams.length > 0 ? '1px solid #f3f4f6' : 'none', display: 'grid', gridTemplateColumns: '2fr 2fr 1fr 1fr 1fr', gap: '1rem', alignItems: 'center' }}>
                <div style={{ fontSize: '1.4rem', color: '#555', fontWeight: 600 }}>👤 本人</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                  {isReg ? (
                    <>
                      <span style={{ fontFamily: 'monospace', fontSize: '1.4rem' }}>
                        {isRevealed('employee', emp.id) ? mn?.my_number : '●●●● ●●●● ●●●●'}
                      </span>
                      <button onClick={() => isRevealed('employee', emp.id)
                        ? setRevealedIds(prev => { const s = new Set(prev); s.delete(`employee_${emp.id}`); return s })
                        : handleReveal('employee', emp.id)}
                        style={{ padding: '0.3rem 0.8rem', background: '#667eea', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.1rem', cursor: 'pointer' }}>
                        {isRevealed('employee', emp.id) ? '隠す' : '表示'}
                      </button>
                    </>
                  ) : <span style={{ color: '#ccc', fontSize: '1.4rem' }}>未登録</span>}
                </div>
                <div>
                  {mn?.identity_doc_url
                    ? <button onClick={() => handleViewDoc(mn.identity_doc_url!)} style={{ padding: '0.4rem 0.8rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>👁 確認</button>
                    : <span style={{ color: '#ccc', fontSize: '1.3rem' }}>なし</span>}
                </div>
                <div>
                  {mn?.number_doc_url
                    ? <button onClick={() => handleViewDoc(mn.number_doc_url!)} style={{ padding: '0.4rem 0.8rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>👁 確認</button>
                    : <span style={{ color: '#ccc', fontSize: '1.3rem' }}>なし</span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                  {(() => {
                    const rowStatus = isReg ? '登録済' : (mn?.status === 'pending' ? '依頼中' : '未登録')
                    const rowSc = sc(rowStatus)
                    return <span style={{ padding: '0.4rem 1rem', background: rowSc.bg, color: rowSc.color, borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 700 }}>{rowStatus}</span>
                  })()}
                  <button onClick={() => openRegisterModal(emp)}
                    style={{ padding: '0.4rem 0.8rem', background: isReg ? '#667eea' : '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 700 }}>
                    {isReg ? '✏️ 編集' : '📝 登録'}
                  </button>
                </div>
              </div>

              {fams.map((fam, idx) => {
                const famReg = fam.my_number_status === 'registered'
                const famStatus = famReg ? '登録済' : (fam.my_number_status === 'pending' ? '依頼中' : '未登録')
                const fsc = sc(famStatus)
                return (
                  <div key={fam.id} style={{ padding: '1.5rem 2.5rem', borderBottom: idx < fams.length - 1 ? '1px solid #f3f4f6' : 'none', display: 'grid', gridTemplateColumns: '2fr 2fr 1fr 1fr 1fr', gap: '1rem', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      <span style={{ fontSize: '1.2rem', color: '#bbb' }}>└</span>
                      <span style={{ fontSize: '1.3rem', color: '#999' }}>{fam.relationship}</span>
                      <span style={{ fontSize: '1.4rem', color: '#555', fontWeight: 600 }}>{getFamilyName(fam)}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                      {famReg ? (
                        <>
                          <span style={{ fontFamily: 'monospace', fontSize: '1.4rem' }}>
                            {isRevealed('family', fam.id) ? fam.my_number : '●●●● ●●●● ●●●●'}
                          </span>
                          <button onClick={() => isRevealed('family', fam.id)
                            ? setRevealedIds(prev => { const s = new Set(prev); s.delete(`family_${fam.id}`); return s })
                            : handleReveal('family', fam.id)}
                            style={{ padding: '0.3rem 0.8rem', background: '#667eea', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.1rem', cursor: 'pointer' }}>
                            {isRevealed('family', fam.id) ? '隠す' : '表示'}
                          </button>
                        </>
                      ) : <span style={{ color: '#ccc', fontSize: '1.4rem' }}>未登録</span>}
                    </div>
                    <div>
                      {fam.identity_doc_url
                        ? <button onClick={() => handleViewDoc(fam.identity_doc_url!)} style={{ padding: '0.4rem 0.8rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>👁 確認</button>
                        : <span style={{ color: '#ccc', fontSize: '1.3rem' }}>なし</span>}
                    </div>
                    <div>
                      {fam.number_doc_url
                        ? <button onClick={() => handleViewDoc(fam.number_doc_url!)} style={{ padding: '0.4rem 0.8rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer' }}>👁 確認</button>
                        : <span style={{ color: '#ccc', fontSize: '1.3rem' }}>なし</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
                      <span style={{ padding: '0.4rem 1rem', background: fsc.bg, color: fsc.color, borderRadius: '0.8rem', fontSize: '1.2rem', fontWeight: 700 }}>
                        {famStatus}
                      </span>
                      <button onClick={() => openFamilyModal(fam)}
                        style={{ padding: '0.4rem 0.8rem', background: famReg ? '#667eea' : '#10b981', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 700 }}>
                        {famReg ? '✏️ 編集' : '📝 登録'}
                      </button>
                      {!famReg && (
                        <button onClick={() => openRequestModal({ kind: 'family', employee: emp, family: fam })}
                          style={{ padding: '0.4rem 0.8rem', background: '#f59e0b', color: 'white', border: 'none', borderRadius: '0.5rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 700 }}>
                          📨 依頼
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      {/* 本人登録モーダル */}
      {showRegisterModal && selectedEmployee && (
        <div style={{ position: 'fixed', inset: 0, background: 'white', zIndex: 1000, overflowY: 'auto' }}>
          <div style={{ maxWidth: '800px', margin: '0 auto', padding: '4rem 3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem' }}>
              <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>🔒 マイナンバー登録 - {getName(selectedEmployee)}</h1>
              <button onClick={() => setShowRegisterModal(false)} style={{ padding: '1rem 2rem', background: '#e5e7eb', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', cursor: 'pointer' }}>✕ 閉じる</button>
            </div>
            <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: '1.5rem', padding: '1.5rem 2rem', marginBottom: '3rem' }}>
              <p style={{ fontSize: '1.4rem', color: '#991b1b', fontWeight: 600 }}>⚠️ 特定個人情報 - この情報は厳重に管理されます</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
              <div style={{ background: '#f9fafb', borderRadius: '1.5rem', padding: '2rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div><span style={{ fontSize: '1.3rem', color: '#999' }}>氏名</span><div style={{ fontSize: '1.6rem', fontWeight: 600 }}>{getName(selectedEmployee)}</div></div>
                <div><span style={{ fontSize: '1.3rem', color: '#999' }}>部署</span><div style={{ fontSize: '1.6rem', fontWeight: 600 }}>{selectedEmployee.department || '-'}</div></div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '1.6rem', fontWeight: 700, marginBottom: '1rem', color: '#333' }}>マイナンバー（12桁）<span style={{ fontSize: '1.3rem', color: '#999', fontWeight: 400, marginLeft: '1rem' }}>※空欄の場合は番号を変更しません</span></label>
                <input type="text" maxLength={12} value={regForm.my_number} onChange={e => setRegForm(p => ({ ...p, my_number: e.target.value.replace(/\D/g, '') }))} placeholder="123456789012"
                  style={{ width: '100%', padding: '1.5rem', fontSize: '2rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', fontFamily: 'monospace', boxSizing: 'border-box', letterSpacing: '0.2em' }} />
                <p style={{ fontSize: '1.3rem', color: regForm.my_number.length === 12 ? '#10b981' : '#999', marginTop: '0.5rem' }}>{regForm.my_number.length}/12桁 {regForm.my_number.length === 12 && '✅'}</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                <DocUploadField label="📄 身元確認書類" desc="運転免許証・パスポート・健康保険証など" file={regForm.identity_doc} fileUrl={regForm.identity_doc_url} onFile={f => setRegForm(p => ({ ...p, identity_doc: f }))} onView={() => handleViewDoc(regForm.identity_doc_url)} onDelete={() => handleDeleteEmpDoc('identity')} />
                <DocUploadField label="🔢 番号確認書類" desc="マイナンバーカード・通知カードなど" file={regForm.number_doc} fileUrl={regForm.number_doc_url} onFile={f => setRegForm(p => ({ ...p, number_doc: f }))} onView={() => handleViewDoc(regForm.number_doc_url)} onDelete={() => handleDeleteEmpDoc('number')} />
              </div>
              <div style={{ display: 'flex', gap: '1.5rem' }}>
                <button onClick={handleSaveEmployee} disabled={saving} style={{ flex: 1, padding: '1.8rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1.2rem', fontSize: '1.8rem', fontWeight: 700, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>{saving ? '保存中...' : '💾 保存する'}</button>
                <button onClick={() => setShowRegisterModal(false)} style={{ padding: '1.8rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1.2rem', fontSize: '1.8rem', fontWeight: 700, cursor: 'pointer' }}>キャンセル</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 家族登録モーダル */}
      {showFamilyModal && selectedFamily && (
        <div style={{ position: 'fixed', inset: 0, background: 'white', zIndex: 1000, overflowY: 'auto' }}>
          <div style={{ maxWidth: '800px', margin: '0 auto', padding: '4rem 3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3rem' }}>
              <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333' }}>🔒 マイナンバー登録 - {selectedFamily.relationship}：{getFamilyName(selectedFamily)}</h1>
              <button onClick={() => setShowFamilyModal(false)} style={{ padding: '1rem 2rem', background: '#e5e7eb', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', cursor: 'pointer' }}>✕ 閉じる</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '1.6rem', fontWeight: 700, marginBottom: '1rem' }}>マイナンバー（12桁） <span style={{ color: '#ef4444' }}>*</span></label>
                <input type="text" maxLength={12} value={famForm.my_number} onChange={e => setFamForm(p => ({ ...p, my_number: e.target.value.replace(/\D/g, '') }))} placeholder="123456789012"
                  style={{ width: '100%', padding: '1.5rem', fontSize: '2rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', fontFamily: 'monospace', boxSizing: 'border-box', letterSpacing: '0.2em' }} />
                <p style={{ fontSize: '1.3rem', color: famForm.my_number.length === 12 ? '#10b981' : '#999', marginTop: '0.5rem' }}>{famForm.my_number.length}/12桁 {famForm.my_number.length === 12 && '✅'}</p>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                <DocUploadField label="📄 身元確認書類" desc="運転免許証・パスポート・健康保険証など" file={famForm.identity_doc} fileUrl={famForm.identity_doc_url} onFile={f => setFamForm(p => ({ ...p, identity_doc: f }))} onView={() => handleViewDoc(famForm.identity_doc_url)} onDelete={() => handleDeleteFamDoc('identity')} />
                <DocUploadField label="🔢 番号確認書類" desc="マイナンバーカード・通知カードなど" file={famForm.number_doc} fileUrl={famForm.number_doc_url} onFile={f => setFamForm(p => ({ ...p, number_doc: f }))} onView={() => handleViewDoc(famForm.number_doc_url)} onDelete={() => handleDeleteFamDoc('number')} />
              </div>
              <div style={{ display: 'flex', gap: '1.5rem' }}>
                <button onClick={handleSaveFamily} disabled={saving} style={{ flex: 1, padding: '1.8rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1.2rem', fontSize: '1.8rem', fontWeight: 700, cursor: 'pointer', opacity: saving ? 0.6 : 1 }}>{saving ? '保存中...' : '💾 保存する'}</button>
                <button onClick={() => setShowFamilyModal(false)} style={{ padding: '1.8rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1.2rem', fontSize: '1.8rem', fontWeight: 700, cursor: 'pointer' }}>キャンセル</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* パスワード確認モーダル */}
      {showPasswordModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', width: '90%', maxWidth: '420px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🔐</div>
              <h2 style={{ fontSize: '2rem', fontWeight: 900, color: '#333' }}>パスワード確認</h2>
              <p style={{ fontSize: '1.4rem', color: '#666', marginTop: '0.5rem' }}>マイナンバーを表示するには管理者パスワードを入力してください</p>
            </div>
            <input type="password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && handlePasswordSubmit()} placeholder="パスワードを入力" autoFocus
              style={{ width: '100%', padding: '1.5rem', fontSize: '1.6rem', border: `2px solid ${passwordError ? '#ef4444' : '#e5e7eb'}`, borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }} />
            {passwordError && <p style={{ color: '#ef4444', fontSize: '1.3rem', marginTop: '0.5rem' }}>{passwordError}</p>}
            <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem' }}>
              <button onClick={handlePasswordSubmit} style={{ flex: 1, padding: '1.3rem', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>確認</button>
              <button onClick={() => setShowPasswordModal(false)} style={{ flex: 1, padding: '1.3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.5rem', fontWeight: 700, cursor: 'pointer' }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {/* 提出依頼モーダル */}
      {showRequestModal && requestTarget && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }}>
          <div style={{ background: 'white', borderRadius: '2rem', padding: '3rem', width: '90%', maxWidth: '600px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '2.2rem', fontWeight: 900, color: '#333' }}>📨 提出依頼を送信</h2>
              <button onClick={() => setShowRequestModal(false)} style={{ padding: '0.8rem 1.5rem', background: '#e5e7eb', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ background: '#f9fafb', borderRadius: '1.2rem', padding: '1.5rem 2rem', marginBottom: '2rem' }}>
              <div style={{ fontSize: '1.3rem', color: '#999', marginBottom: '0.5rem' }}>送信先</div>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#333' }}>{getName(requestTarget.employee)}</div>
              <div style={{ fontSize: '1.3rem', color: '#666', marginTop: '0.3rem' }}>{requestTarget.employee.email}</div>
              {requestTarget.kind === 'family' && (
                <div style={{ marginTop: '0.8rem', padding: '0.8rem 1.2rem', background: '#fef3c7', borderRadius: '0.8rem', fontSize: '1.3rem', color: '#92400e', fontWeight: 600 }}>
                  📋 対象家族：{requestTarget.family.relationship}　{getFamilyName(requestTarget.family)}
                </div>
              )}
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem', color: '#333' }}>
                マイナンバーの利用目的 <span style={{ background: '#ef4444', color: 'white', fontSize: '1.1rem', fontWeight: 700, padding: '0.2rem 0.6rem', borderRadius: '0.4rem', marginLeft: '0.5rem' }}>必須</span>
              </label>
              <p style={{ fontSize: '1.3rem', color: '#666', marginBottom: '1rem' }}>利用目的を1つ以上選択してください。</p>
              <div style={{ border: '1px solid #e5e7eb', borderRadius: '1rem', overflow: 'hidden' }}>
                {PURPOSES.map((p, i) => (
                  <label key={p.key} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1.2rem 1.5rem', cursor: 'pointer', background: selectedPurposes[p.key] ? '#eff6ff' : 'white', borderBottom: i < PURPOSES.length - 1 ? '1px solid #f3f4f6' : 'none' }}>
                    <input type="checkbox" checked={selectedPurposes[p.key]} onChange={() => togglePurpose(p.key)}
                      style={{ width: '1.8rem', height: '1.8rem', cursor: 'pointer', accentColor: '#667eea' }} />
                    <span style={{ fontSize: '1.4rem', color: '#333' }}>{p.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '1.5rem', fontWeight: 700, marginBottom: '1rem', color: '#333' }}>メッセージ</label>
              <textarea value={requestMessage} onChange={e => setRequestMessage(e.target.value)} rows={8}
                style={{ width: '100%', padding: '1.5rem', fontSize: '1.4rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box', resize: 'vertical', lineHeight: 1.8 }} />
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
              <button onClick={handleSendRequest} disabled={requestSending}
                style={{ flex: 1, padding: '1.5rem', background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 700, cursor: 'pointer', opacity: requestSending ? 0.6 : 1 }}>
                {requestSending ? '送信中...' : '📨 提出依頼を送信する'}
              </button>
              <button onClick={() => setShowRequestModal(false)} style={{ padding: '1.5rem 2.5rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 700, cursor: 'pointer' }}>キャンセル</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}