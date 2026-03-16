'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Sidebar from '@/app/components/Sidebar'
import { supabase } from '@/lib/supabase'

type Employee = { id: number; last_name?: string | null; first_name?: string | null; name?: string | null; email?: string | null; department?: string | null }
type FamilyMember = { id: number; relationship: string; last_name?: string | null; first_name?: string | null; name?: string | null }

const PREF_LIST = ['北海道','青森県','岩手県','宮城県','秋田県','山形県','福島県','茨城県','栃木県','群馬県','埼玉県','千葉県','東京都','神奈川県','新潟県','富山県','石川県','福井県','山梨県','長野県','岐阜県','静岡県','愛知県','三重県','滋賀県','京都府','大阪府','兵庫県','奈良県','和歌山県','鳥取県','島根県','岡山県','広島県','山口県','徳島県','香川県','愛媛県','高知県','福岡県','佐賀県','長崎県','熊本県','大分県','宮崎県','鹿児島県','沖縄県']
const RELATIONSHIPS = ['配偶者', '長男', '長女', '次男', '次女', '三男', '三女', '父', '母', '祖父', '祖母', '義父', '義母', '兄', '弟', '姉', '妹', 'その他']
const SOCIAL_INS = ['扶養しない', '扶養する', '不明']
const TAX_STATUS = ['扶養しない', '扶養しない（同一生計配偶者）', '扶養する（源泉控除対象者）', '配偶者特別控除対象者', '不明']

function empName(e: Employee) { return e.last_name ? `${e.last_name}${e.first_name ?? ''}` : (e.name ?? `ID:${e.id}`) }
function familyName(f: FamilyMember) { return f.last_name ? `${f.last_name}${f.first_name ?? ''}` : (f.name ?? `ID:${f.id}`) }

const fetchAddress = async (postal: string) => {
  const code = postal.replace('-', '')
  if (code.length !== 7) return null
  try {
    const r = await fetch(`https://geoapi.heartrails.com/api/json?method=searchByPostal&postal=${code}`)
    if (!r.ok) return null
    const d = await r.json()
    if (!d.response?.location?.length) return null
    const loc = d.response.location[0]
    return { prefecture: loc.prefecture || '', city: loc.city || '', street: loc.town || '' }
  } catch { return null }
}

export default function WorkflowNewPage() {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [step, setStep] = useState<'select' | 'form'>('select')
  const [selectedType, setSelectedType] = useState('')
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedEmpId, setSelectedEmpId] = useState('')
  const [selectedEmp, setSelectedEmp] = useState<Employee | null>(null)
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([])
  const [form, setForm] = useState<Record<string, string>>({})
  const [file, setFile] = useState<File | null>(null)
  const [juminSame, setJuminSame] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase.from('employees').select('id, last_name, first_name, name, email, department').order('id').then(({ data }) => setEmployees(data || []))
  }, [])

  useEffect(() => {
    if (selectedEmpId && selectedType === '扶養削除') {
      supabase.from('family_members').select('id, relationship, last_name, first_name, name').eq('employee_id', selectedEmpId)
        .then(({ data }) => setFamilyMembers(data || []))
    }
  }, [selectedEmpId, selectedType])

  function setF(key: string, val: string) { setForm(p => ({ ...p, [key]: val })) }

  async function autoFillAddress(postalKey: string, prefKey: string, cityKey: string, streetKey: string) {
    const postal = form[postalKey] || ''
    const addr = await fetchAddress(postal)
    if (addr) { setF(prefKey, addr.prefecture); setF(cityKey, addr.city); setF(streetKey, addr.street) }
  }

  async function handleSubmit() {
    if (!selectedEmpId) { alert('従業員を選択してください'); return }
    if (selectedType === '住所変更') {
      if (!form.changed_date) { alert('変更日を入力してください'); return }
      if (!form.current_postal_code || !form.current_city) { alert('現住所（郵便番号・市区町村）を入力してください'); return }
      if (!file) { alert('証明書類を添付してください'); return }
    }
    setSaving(true)
    try {
      let attachmentUrl: string | null = null
      if (file) {
        const ext = file.name.split('.').pop()
        const path = `${selectedEmpId}/${Date.now()}.${ext}`
        const { data: upData, error: upErr } = await supabase.storage.from('workflow-attachments').upload(path, file)
        if (upErr) { alert('ファイルのアップロードに失敗しました: ' + upErr.message); setSaving(false); return }
        const { data: { publicUrl } } = supabase.storage.from('workflow-attachments').getPublicUrl(upData.path)
        attachmentUrl = publicUrl
      }

      const requestData = { ...form }
      if (selectedType === '住所変更' && juminSame) {
        requestData.jumin_postal_code = form.current_postal_code || ''
        requestData.jumin_prefecture  = form.current_prefecture  || ''
        requestData.jumin_city        = form.current_city        || ''
        requestData.jumin_street      = form.current_street      || ''
        requestData.jumin_building    = form.current_building    || ''
      }

      const emp = employees.find(e => e.id === parseInt(selectedEmpId))
      const { error } = await supabase.from('workflow_requests').insert({
        type:          selectedType,
        employee_id:   parseInt(selectedEmpId),
        employee_name: emp ? empName(emp) : '',
        status:        '申請中',
        request_data:  requestData,
        attachment_url: attachmentUrl,
      })
      if (error) { alert('申請の保存に失敗しました: ' + error.message); setSaving(false); return }
      alert('申請を提出しました')
      router.push('/dashboard/workflow')
    } catch (e) { console.error(e); alert('エラーが発生しました') }
    finally { setSaving(false) }
  }

  const inp: React.CSSProperties = { width: '100%', padding: '1.1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '1rem', outline: 'none', boxSizing: 'border-box' }
  const label: React.CSSProperties = { display: 'block', fontSize: '1.3rem', fontWeight: 600, color: '#555', marginBottom: '0.6rem' }
  const req = <span style={{ color: '#ef4444' }}>*</span>

  const TYPES = [
    { type: '住所変更',   icon: '🏠', desc: '現住所・住民票住所・通勤経路の変更' },
    { type: '扶養追加',   icon: '👨‍👩‍👧', desc: '扶養家族の追加登録' },
    { type: '扶養削除',   icon: '👤', desc: '扶養家族の削除' },
    { type: '氏名変更',   icon: '✍️', desc: '氏名・ヨミガナの変更' },
    { type: '通勤経路変更', icon: '🚃', desc: '通勤経路・交通費の変更' },
  ]

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem', minWidth: 0, maxWidth: '900px' }}>

        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '3rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#333', margin: 0 }}>新規申請</h1>
          <button onClick={() => router.push('/dashboard/workflow')} style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>← 戻る</button>
        </div>

        {/* 従業員選択（常時表示） */}
        <div style={{ background: 'white', borderRadius: '2rem', padding: '2.5rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#333', marginBottom: '1.5rem' }}>① 申請従業員を選択</div>
          <select value={selectedEmpId} onChange={e => { setSelectedEmpId(e.target.value); setSelectedEmp(employees.find(emp => emp.id === parseInt(e.target.value)) || null) }} style={inp}>
            <option value="">従業員を選択してください...</option>
            {employees.map(e => <option key={e.id} value={e.id}>{empName(e)}{e.department ? `（${e.department}）` : ''}</option>)}
          </select>
        </div>

        {/* タイプ選択 */}
        {step === 'select' && (
          <div style={{ background: 'white', borderRadius: '2rem', padding: '2.5rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, color: '#333', marginBottom: '1.5rem' }}>② 申請タイプを選択</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1.5rem' }}>
              {TYPES.map(t => (
                <button key={t.type} onClick={() => { setSelectedType(t.type); setStep('form'); setForm({}) }} disabled={!selectedEmpId}
                  style={{ padding: '2rem', background: !selectedEmpId ? '#f9fafb' : 'linear-gradient(135deg, #f8f9ff 0%, #f0f0ff 100%)', border: `2px solid ${!selectedEmpId ? '#e5e7eb' : '#c7d2fe'}`, borderRadius: '1.5rem', cursor: !selectedEmpId ? 'not-allowed' : 'pointer', textAlign: 'left', transition: 'all 0.15s' }}
                  onMouseEnter={e => { if (selectedEmpId) e.currentTarget.style.borderColor = '#667eea' }}
                  onMouseLeave={e => { if (selectedEmpId) e.currentTarget.style.borderColor = '#c7d2fe' }}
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
            <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', padding: '1.5rem 2.5rem', borderRadius: '1.5rem 1.5rem 0 0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span style={{ fontSize: '2rem' }}>{TYPES.find(t => t.type === selectedType)?.icon}</span>
              <span style={{ fontSize: '1.8rem', fontWeight: 700, color: 'white' }}>{selectedType}申請フォーム</span>
              <button onClick={() => setStep('select')} style={{ marginLeft: 'auto', padding: '0.6rem 1.5rem', background: 'rgba(255,255,255,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '0.8rem', fontSize: '1.3rem', cursor: 'pointer' }}>← タイプを変更</button>
            </div>
            <div style={{ background: 'white', padding: '3rem', borderRadius: '0 0 2rem 2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>

              {/* 住所変更 */}
              {selectedType === '住所変更' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
                  <div>
                    <label style={label}>変更日 {req}</label>
                    <input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={inp} />
                  </div>

                  <div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#667eea', marginBottom: '1.5rem', paddingBottom: '0.8rem', borderBottom: '2px solid #e0e7ff' }}>🏠 現住所</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                      <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '1rem' }}>
                        <div style={{ flex: 1 }}>
                          <label style={label}>郵便番号 {req}</label>
                          <input value={form.current_postal_code || ''} onChange={e => setF('current_postal_code', e.target.value)}
                            onBlur={() => autoFillAddress('current_postal_code', 'current_prefecture', 'current_city', 'current_street')}
                            placeholder="1234567（ハイフン不要）" style={inp} />
                        </div>
                        <div style={{ flex: 2 }}>
                          <label style={label}>都道府県 {req}</label>
                          <select value={form.current_prefecture || ''} onChange={e => setF('current_prefecture', e.target.value)} style={inp}>
                            <option value="">選択...</option>
                            {PREF_LIST.map(p => <option key={p}>{p}</option>)}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label style={label}>市区町村 {req}</label>
                        <input value={form.current_city || ''} onChange={e => setF('current_city', e.target.value)} style={inp} />
                      </div>
                      <div>
                        <label style={label}>番地</label>
                        <input value={form.current_street || ''} onChange={e => setF('current_street', e.target.value)} style={inp} />
                      </div>
                      <div style={{ gridColumn: '1 / -1' }}>
                        <label style={label}>建物名・部屋番号</label>
                        <input value={form.current_building || ''} onChange={e => setF('current_building', e.target.value)} style={inp} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '1.5rem', paddingBottom: '0.8rem', borderBottom: '2px solid #e0e7ff' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#667eea' }}>📄 住民票住所</div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', cursor: 'pointer', fontSize: '1.4rem', color: '#555' }}>
                        <input type="checkbox" checked={juminSame} onChange={e => setJuminSame(e.target.checked)} style={{ width: '1.8rem', height: '1.8rem', accentColor: '#667eea' }} />
                        現住所と同じ
                      </label>
                    </div>
                    {!juminSame && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                        <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '1rem' }}>
                          <div style={{ flex: 1 }}>
                            <label style={label}>郵便番号</label>
                            <input value={form.jumin_postal_code || ''} onChange={e => setF('jumin_postal_code', e.target.value)}
                              onBlur={() => autoFillAddress('jumin_postal_code', 'jumin_prefecture', 'jumin_city', 'jumin_street')}
                              placeholder="1234567" style={inp} />
                          </div>
                          <div style={{ flex: 2 }}>
                            <label style={label}>都道府県</label>
                            <select value={form.jumin_prefecture || ''} onChange={e => setF('jumin_prefecture', e.target.value)} style={inp}>
                              <option value="">選択...</option>
                              {PREF_LIST.map(p => <option key={p}>{p}</option>)}
                            </select>
                          </div>
                        </div>
                        <div><label style={label}>市区町村</label><input value={form.jumin_city || ''} onChange={e => setF('jumin_city', e.target.value)} style={inp} /></div>
                        <div><label style={label}>番地</label><input value={form.jumin_street || ''} onChange={e => setF('jumin_street', e.target.value)} style={inp} /></div>
                        <div style={{ gridColumn: '1 / -1' }}><label style={label}>建物名・部屋番号</label><input value={form.jumin_building || ''} onChange={e => setF('jumin_building', e.target.value)} style={inp} /></div>
                      </div>
                    )}
                  </div>

                  <div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#667eea', marginBottom: '1.5rem', paddingBottom: '0.8rem', borderBottom: '2px solid #e0e7ff' }}>🚃 通勤経路</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                      <div><label style={label}>出発地（最寄り駅・住所）</label><input value={form.commute_from || ''} onChange={e => setF('commute_from', e.target.value)} placeholder="例: ○○駅" style={inp} /></div>
                      <div><label style={label}>路線・交通手段</label><input value={form.commute_route || ''} onChange={e => setF('commute_route', e.target.value)} placeholder="例: ○○線→△△線" style={inp} /></div>
                      <div><label style={label}>所要時間（分）</label><input type="number" value={form.commute_time || ''} onChange={e => setF('commute_time', e.target.value)} placeholder="30" style={inp} /></div>
                      <div><label style={label}>月額交通費（円）</label><input type="number" value={form.commute_fee || ''} onChange={e => setF('commute_fee', e.target.value)} placeholder="10000" style={inp} /></div>
                    </div>
                  </div>

                  <div>
                    <label style={label}>証明書類（住民票・公共料金領収書など） {req}</label>
                    <div onClick={() => fileRef.current?.click()} style={{ border: `2px dashed ${file ? '#10b981' : '#e5e7eb'}`, borderRadius: '1rem', padding: '2.5rem', textAlign: 'center', cursor: 'pointer', background: file ? '#f0fdf4' : '#fafafa' }}>
                      <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setFile(e.target.files?.[0] || null)} style={{ display: 'none' }} />
                      {file ? (
                        <div>
                          <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📎</div>
                          <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#065f46' }}>{file.name}</div>
                          <button onClick={e => { e.stopPropagation(); setFile(null) }} style={{ marginTop: '0.8rem', padding: '0.4rem 1.2rem', background: '#fee2e2', color: '#991b1b', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', cursor: 'pointer' }}>削除</button>
                        </div>
                      ) : (
                        <div>
                          <div style={{ fontSize: '3rem', marginBottom: '0.8rem' }}>📁</div>
                          <div style={{ fontSize: '1.4rem', color: '#667eea', fontWeight: 600 }}>クリックしてファイルを選択</div>
                          <div style={{ fontSize: '1.2rem', color: '#999', marginTop: '0.4rem' }}>PDF・JPG・PNG 対応</div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 扶養追加 */}
              {selectedType === '扶養追加' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label style={label}>続柄 {req}</label>
                      <select value={form.relationship || ''} onChange={e => setF('relationship', e.target.value)} style={inp}>
                        <option value="">選択してください</option>
                        {RELATIONSHIPS.map(r => <option key={r}>{r}</option>)}
                      </select>
                    </div>
                    <div><label style={label}>姓 {req}</label><input value={form.last_name || ''} onChange={e => setF('last_name', e.target.value)} style={inp} /></div>
                    <div><label style={label}>名 {req}</label><input value={form.first_name || ''} onChange={e => setF('first_name', e.target.value)} style={inp} /></div>
                    <div><label style={label}>姓（ヨミガナ）</label><input value={form.last_name_kana || ''} onChange={e => setF('last_name_kana', e.target.value)} placeholder="カタカナ" style={inp} /></div>
                    <div><label style={label}>名（ヨミガナ）</label><input value={form.first_name_kana || ''} onChange={e => setF('first_name_kana', e.target.value)} placeholder="カタカナ" style={inp} /></div>
                    <div><label style={label}>生年月日</label><input type="date" value={form.birth_date || ''} onChange={e => setF('birth_date', e.target.value)} style={inp} /></div>
                    <div>
                      <label style={label}>性別</label>
                      <select value={form.gender || ''} onChange={e => setF('gender', e.target.value)} style={inp}>
                        <option value="">選択</option><option>男</option><option>女</option><option>その他</option>
                      </select>
                    </div>
                    <div><label style={label}>電話番号</label><input value={form.phone || ''} onChange={e => setF('phone', e.target.value)} style={inp} /></div>
                    <div><label style={label}>職業</label><input value={form.occupation || ''} onChange={e => setF('occupation', e.target.value)} style={inp} /></div>
                    <div>
                      <label style={label}>同居・別居</label>
                      <select value={form.residence || '同居'} onChange={e => setF('residence', e.target.value)} style={inp}>
                        <option>同居</option><option>別居</option>
                      </select>
                    </div>
                    <div><label style={label}>年収見込み（円）</label><input type="number" value={form.annual_estimated_income || ''} onChange={e => setF('annual_estimated_income', e.target.value)} style={inp} /></div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div>
                      <label style={label}>社会保険の扶養状況</label>
                      <select value={form.social_insurance_status || '不明'} onChange={e => setF('social_insurance_status', e.target.value)} style={inp}>
                        {SOCIAL_INS.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={label}>税法上の扶養状況</label>
                      <select value={form.tax_status || '扶養しない'} onChange={e => setF('tax_status', e.target.value)} style={inp}>
                        {TAX_STATUS.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div><label style={label}>変更日</label><input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={inp} /></div>
                  </div>
                </div>
              )}

              {/* 扶養削除 */}
              {selectedType === '扶養削除' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  {familyMembers.length === 0 ? (
                    <div style={{ padding: '2rem', background: '#fff7ed', borderRadius: '1rem', color: '#92400e', fontSize: '1.4rem' }}>
                      ⚠️ {selectedEmpId ? '扶養家族が登録されていません' : '先に従業員を選択してください'}
                    </div>
                  ) : (
                    <div>
                      <label style={label}>削除する扶養家族 {req}</label>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                        {familyMembers.map(f => (
                          <label key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', padding: '1.2rem 1.5rem', background: form.family_member_id === String(f.id) ? '#f0f0ff' : '#f9fafb', border: `2px solid ${form.family_member_id === String(f.id) ? '#667eea' : '#e5e7eb'}`, borderRadius: '1rem', cursor: 'pointer' }}>
                            <input type="radio" name="family" value={f.id} checked={form.family_member_id === String(f.id)} onChange={() => setF('family_member_id', String(f.id))} style={{ width: '1.8rem', height: '1.8rem', accentColor: '#667eea' }} />
                            <div>
                              <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#333' }}>{familyName(f)}</div>
                              <div style={{ fontSize: '1.2rem', color: '#666' }}>{f.relationship}</div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  <div><label style={label}>削除理由</label><input value={form.delete_reason || ''} onChange={e => setF('delete_reason', e.target.value)} placeholder="例: 就職により扶養対象外となった" style={inp} /></div>
                  <div><label style={label}>変更日</label><input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={inp} /></div>
                </div>
              )}

              {/* 氏名変更 */}
              {selectedType === '氏名変更' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  {selectedEmp && (
                    <div style={{ background: '#f9fafb', borderRadius: '1rem', padding: '1.5rem 2rem', fontSize: '1.4rem', color: '#555' }}>
                      現在の氏名: <strong>{empName(selectedEmp)}</strong>
                    </div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div><label style={label}>新しい姓 {req}</label><input value={form.new_last_name || ''} onChange={e => setF('new_last_name', e.target.value)} style={inp} /></div>
                    <div><label style={label}>新しい名 {req}</label><input value={form.new_first_name || ''} onChange={e => setF('new_first_name', e.target.value)} style={inp} /></div>
                    <div><label style={label}>姓ヨミガナ（新）</label><input value={form.new_last_name_kana || ''} onChange={e => setF('new_last_name_kana', e.target.value)} placeholder="カタカナ" style={inp} /></div>
                    <div><label style={label}>名ヨミガナ（新）</label><input value={form.new_first_name_kana || ''} onChange={e => setF('new_first_name_kana', e.target.value)} placeholder="カタカナ" style={inp} /></div>
                    <div><label style={label}>変更日 {req}</label><input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={inp} /></div>
                  </div>
                  <div>
                    <label style={label}>戸籍謄本等の書類（任意）</label>
                    <div onClick={() => fileRef.current?.click()} style={{ border: `2px dashed ${file ? '#10b981' : '#e5e7eb'}`, borderRadius: '1rem', padding: '2rem', textAlign: 'center', cursor: 'pointer', background: file ? '#f0fdf4' : '#fafafa' }}>
                      <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setFile(e.target.files?.[0] || null)} style={{ display: 'none' }} />
                      {file ? <div style={{ fontSize: '1.4rem', color: '#065f46', fontWeight: 600 }}>📎 {file.name}</div> : <div style={{ fontSize: '1.4rem', color: '#667eea', fontWeight: 600 }}>📁 クリックしてファイルを選択（任意）</div>}
                    </div>
                  </div>
                </div>
              )}

              {/* 通勤経路変更 */}
              {selectedType === '通勤経路変更' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                    <div><label style={label}>出発地（最寄り駅・住所） {req}</label><input value={form.commute_from || ''} onChange={e => setF('commute_from', e.target.value)} placeholder="例: ○○駅" style={inp} /></div>
                    <div><label style={label}>路線・交通手段 {req}</label><input value={form.commute_route || ''} onChange={e => setF('commute_route', e.target.value)} placeholder="例: ○○線→△△線" style={inp} /></div>
                    <div><label style={label}>所要時間（分）</label><input type="number" value={form.commute_time || ''} onChange={e => setF('commute_time', e.target.value)} placeholder="30" style={inp} /></div>
                    <div><label style={label}>月額交通費（円）</label><input type="number" value={form.commute_fee || ''} onChange={e => setF('commute_fee', e.target.value)} placeholder="10000" style={inp} /></div>
                    <div><label style={label}>変更日 {req}</label><input type="date" value={form.changed_date || ''} onChange={e => setF('changed_date', e.target.value)} style={inp} /></div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* 送信ボタン */}
        {step === 'form' && (
          <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'flex-end' }}>
            <button onClick={() => setStep('select')} style={{ padding: '1.2rem 3rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
            <button onClick={handleSubmit} disabled={saving || !selectedEmpId}
              style={{ padding: '1.2rem 3.5rem', background: saving || !selectedEmpId ? '#ccc' : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '1rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: saving || !selectedEmpId ? 'not-allowed' : 'pointer', boxShadow: saving || !selectedEmpId ? 'none' : '0 4px 15px rgba(102,126,234,0.4)' }}>
              {saving ? '⏳ 申請中...' : '📨 申請を提出する'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
