'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Sidebar from '@/app/components/Sidebar'

interface Employee {
  id: number
  name: string
  last_name?: string
  first_name?: string
  email: string
  department: string
  department_code?: string
  position: string
  employment_type: string
  location: string
  age?: number
  gender?: string
  status: string
  join_date: string
  [key: string]: any
}

interface FormField {
  id: number
  field_name: string
  field_label: string
  field_type: string
  category_id?: number
  options?: string
  is_active: boolean
  order_index: number
}

interface Column {
  key: string
  label: string
  categoryLabel?: string  // カテゴリ名（セクション）
  width: string
  visible: boolean
  filterable: boolean
  filterValues: string[]
}

// ---- SmartHR-style filter types ----
type FilterOp = 'eq' | 'neq' | 'empty' | 'notempty'
type JoinOp = 'and' | 'or'
const OP_LABELS: Record<FilterOp, string> = {
  eq: 'が次に等しい',
  neq: 'が次に等しくない',
  empty: 'が空である',
  notempty: 'が空ではない',
}
interface FilterCondition { id: string; field: string; op: FilterOp; values: string[] }
interface FilterGroup { id: string; conditions: FilterCondition[] }
const mkId = () => Math.random().toString(36).slice(2)
const mkCond = (field = ''): FilterCondition => ({ id: mkId(), field, op: 'eq', values: [] })
const mkGroup = (): FilterGroup => ({ id: mkId(), conditions: [mkCond()] })
const FIXED_COL_KEYS = new Set(['employee_number', 'name'])

const FIXED_COLUMNS: Column[] = [
  { key: 'employee_number', label: '社員番号',   width: '100px', visible: true,  filterable: false, filterValues: [] },
  { key: 'name',            label: '名前',       width: '150px', visible: true,  filterable: false, filterValues: [] },
  { key: 'email',           label: 'メール',     width: '200px', visible: true,  filterable: false, filterValues: [] },
  { key: 'department',      label: '部署',       width: '120px', visible: true,  filterable: true,  filterValues: [] },
  { key: 'position',        label: '役職',       width: '100px', visible: true,  filterable: true,  filterValues: ['部長', '課長', '主任', '一般'] },
  { key: 'employment_type', label: '雇用形態',   width: '120px', visible: true,  filterable: true,  filterValues: ['正社員', '契約社員', 'パート', 'アルバイト'] },
  { key: 'location',        label: '勤務地',     width: '100px', visible: true,  filterable: true,  filterValues: ['東京', '大阪', '名古屋', '福岡'] },
  { key: 'age',             label: '年齢',       width: '80px',  visible: false, filterable: false, filterValues: [] },
  { key: 'gender',          label: '性別',       width: '80px',  visible: false, filterable: true,  filterValues: ['男性', '女性', 'その他'] },
  { key: 'join_date',       label: '入社日',     width: '130px', visible: true,  filterable: false, filterValues: [] },
  { key: 'tenure_years',    label: '在籍年数',   width: '100px', visible: false, filterable: false, filterValues: [] },
  { key: 'status',          label: 'ステータス', width: '120px', visible: true,  filterable: true,  filterValues: ['在籍', '休職', '退職', '入社前'] },
]

const calcTenure = (joinDate: string): string => {
  if (!joinDate) return '-'
  const join = new Date(joinDate)
  const now = new Date()
  const months = (now.getFullYear() - join.getFullYear()) * 12 + (now.getMonth() - join.getMonth())
  if (months < 0) return '-'
  const y = Math.floor(months / 12)
  const m = months % 12
  return y > 0 ? (m > 0 ? `${y}年${m}か月` : `${y}年`) : `${m}か月`
}

const toWareki = (dateStr: string): string => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate()
  let era = '', base = 0
  if (y >= 2019 && (y > 2019 || m > 4)) { era = '令和'; base = 2018 }
  else if (y >= 1989 && (y > 1989 || m > 1 || (m === 1 && day >= 8))) { era = '平成'; base = 1988 }
  else if (y >= 1926) { era = '昭和'; base = 1925 }
  else { era = '大正'; base = 1911 }
  const n = y - base
  return `${era}${n === 1 ? '元' : n}年${m}月${day}日`
}

const formatDate = (dateStr: string, mode: 'seireki' | 'wareki') => {
  if (!dateStr) return ''
  if (mode === 'wareki') return toWareki(dateStr)
  const d = new Date(dateStr)
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`
}

const parseOptions = (options?: string | string[]): string[] => {
  if (!options) return []
  if (Array.isArray(options)) return options
  try { return JSON.parse(options) } catch { return options.split(',').map(s => s.trim()).filter(Boolean) }
}

// CSV用: BOM付きUTF-8でダウンロード
const downloadCsv = (rows: string[][], filename: string) => {
  const bom = '\uFEFF'
  const content = bom + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = filename; a.click()
  URL.revokeObjectURL(url)
}

export default function EmployeesPage() {
  const router = useRouter()
  const importRef = useRef<HTMLInputElement>(null)

  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [hoveredRow, setHoveredRow] = useState<number | null>(null)
  const [showFilterModal, setShowFilterModal] = useState(false)
  const [showColumnModal, setShowColumnModal] = useState(false)
  // SmartHR-style filter
  const [filterGroups, setFilterGroups] = useState<FilterGroup[]>([])
  const [joinOps, setJoinOps] = useState<JoinOp[]>([])
  const [tempFilterGroups, setTempFilterGroups] = useState<FilterGroup[]>([])
  const [tempJoinOps, setTempJoinOps] = useState<JoinOp[]>([])
  const [openValDrop, setOpenValDrop] = useState<string | null>(null)
  const [condInputText, setCondInputText] = useState<Record<string, string>>({})
  // Column modal
  const [colSearch, setColSearch] = useState('')
  const [tempCols, setTempCols] = useState<Column[]>([])
  const [showCsvModal, setShowCsvModal] = useState(false)
  const [columns, setColumns] = useState<Column[]>(FIXED_COLUMNS.map(c => ({ ...c })))
  const [sortKey, setSortKey] = useState('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [dateMode, setDateMode] = useState<'seireki' | 'wareki'>('seireki')
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ added: number; updated: number; errors: string[] } | null>(null)

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    try {
      setLoading(true)
      const [empRes, fieldRes, catRes] = await Promise.all([
        supabase.from('employees').select('*').order('id', { ascending: true }),
        supabase.from('form_fields').select('*').eq('is_active', true).order('order_index'),
        supabase.from('form_categories').select('id, category_label').order('order_index'),
      ])
      if (empRes.error) throw empRes.error

      const catMap: Record<number, string> = {}
      for (const cat of catRes.data || []) catMap[cat.id] = cat.category_label

      const fixedKeys = FIXED_COLUMNS.map(c => c.key)
      const customFields: FormField[] = (fieldRes.data || []).filter(
        f => !fixedKeys.includes(f.field_name) && (f.field_type === 'select' || f.field_type === 'text')
      )

      setColumns(prev => {
        const existingKeys = prev.map(c => c.key)
        const newCols: Column[] = customFields
          .filter(f => !existingKeys.includes(f.field_name))
          .map(f => ({
            key: f.field_name,
            label: f.field_label,
            categoryLabel: f.category_id ? catMap[f.category_id] : undefined,
            width: '120px',
            visible: false,
            filterable: f.field_type === 'select',
            filterValues: f.field_type === 'select' ? parseOptions(f.options) : [],
          }))
        return [...prev, ...newCols]
      })

      const empData: Employee[] = (empRes.data || []).map(emp => ({
        ...emp,
        name: emp.last_name && emp.first_name ? `${emp.last_name} ${emp.first_name}` : emp.name || '',
      }))

      // 部署の動的フィルター値を生成
      const depts = [...new Set(empData.map(e => e.department).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ja'))
      setColumns(prev => prev.map(c => c.key === 'department' ? { ...c, filterable: true, filterValues: depts } : c))

      if (empData.length > 0) {
        const { data: customData } = await supabase
          .from('employee_custom_data')
          .select('employee_id, field_name, field_value')
        for (const emp of empData) {
          const rows = (customData || []).filter(r => r.employee_id === emp.id)
          for (const row of rows) emp[row.field_name] = row.field_value
        }
      }

      setEmployees(empData)
    } catch (e) {
      console.error('データ取得エラー:', e)
      alert('従業員データの取得に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  // ===== CSV エクスポート =====
  const exportCsv = (mode: 'current' | 'all') => {
    const targetEmployees = mode === 'current' ? filteredEmployees : employees
    const targetColumns  = mode === 'current' ? visibleColumns : columns

    const header = targetColumns.map(c => c.label)
    const rows = targetEmployees.map(emp =>
      targetColumns.map(col =>
        col.key === 'join_date' ? (emp[col.key] ?? '') : (emp[col.key] ?? '')
      )
    )
    const date = new Date().toISOString().slice(0, 10)
    downloadCsv([header, ...rows], `employees_${mode}_${date}.csv`)
    setShowCsvModal(false)
  }

  // ===== CSV インポート =====
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    setImporting(true)
    setImportResult(null)

    try {
      const text = await file.text()
      // BOM除去
      const cleaned = text.replace(/^\uFEFF/, '')
      const lines = cleaned.split(/\r?\n/).filter(l => l.trim())
      if (lines.length < 2) { alert('データが空です'); setImporting(false); return }

      // ヘッダー行をパース
      const parseRow = (line: string) => {
        const result: string[] = []
        let inQ = false, cur = ''
        for (const ch of line) {
          if (ch === '"') { inQ = !inQ }
          else if (ch === ',' && !inQ) { result.push(cur); cur = '' }
          else { cur += ch }
        }
        result.push(cur)
        return result
      }

      const headers = parseRow(lines[0])
      // ラベル→keyのマッピング
      const labelToKey: Record<string, string> = {}
      for (const col of columns) labelToKey[col.label] = col.key

      const colKeys = headers.map(h => labelToKey[h] || h)
      const emailIdx = colKeys.indexOf('email')
      if (emailIdx === -1) { alert('CSVに「メール」列が必要です'); setImporting(false); return }

      // 既知のキー一覧（固定列 + カスタム列 + last_name/first_name）
      const knownKeys = new Set([
        ...columns.map(c => c.key),
        'last_name', 'first_name', 'id', 'name',
      ])
      const unknownHeaders = headers.filter((h, i) => {
        const key = colKeys[i]
        return !knownKeys.has(key) && key !== 'id'
      })
      const unknownWarning = unknownHeaders.length > 0
        ? `\n⚠️ 不明な列は無視されます: ${unknownHeaders.join('、')}`
        : ''
      if (unknownWarning) {
        const ok = window.confirm(`インポートを開始します。${unknownWarning}\n\n既知の列のみインポートしますか？`)
        if (!ok) { setImporting(false); return }
      }

      let added = 0, updated = 0
      const errors: string[] = []

      for (let i = 1; i < lines.length; i++) {
        const vals = parseRow(lines[i])
        if (vals.length < 2) continue

        const rowData: Record<string, any> = {}
        colKeys.forEach((key, idx) => { if (key !== 'id') rowData[key] = vals[idx] ?? '' })

        const email = rowData['email']
        if (!email) { errors.push(`行${i + 1}: メールアドレスが空です`); continue }

        // last_name / first_name を name から分割
        if (rowData['name'] && !rowData['last_name']) {
          const parts = rowData['name'].split(' ')
          rowData['last_name'] = parts[0] || ''
          rowData['first_name'] = parts.slice(1).join(' ') || ''
        }

        try {
          const { data: existing } = await supabase
            .from('employees')
            .select('id')
            .eq('email', email)
            .single()

          // 固定カラムとカスタムカラムを分離
          const fixedKeys = FIXED_COLUMNS.map(c => c.key).filter(k => k !== 'id' && k !== 'name')
          const empRow: Record<string, any> = {}
          const customRows: { field_name: string; field_value: string }[] = []

          for (const [k, v] of Object.entries(rowData)) {
            if (!knownKeys.has(k)) continue  // 不明な列はスキップ
            if (fixedKeys.includes(k) || k === 'last_name' || k === 'first_name') empRow[k] = v
            else if (k !== 'name') customRows.push({ field_name: k, field_value: String(v) })
          }

          if (existing) {
            // 更新
            await supabase.from('employees').update(empRow).eq('id', existing.id)
            for (const cr of customRows) {
              await supabase.from('employee_custom_data').upsert(
                { employee_id: existing.id, field_name: cr.field_name, field_value: cr.field_value },
                { onConflict: 'employee_id,field_name' }
              )
            }
            updated++
          } else {
            // 新規追加
            empRow.status = empRow.status || '在籍'
            const { data: newEmp, error: insErr } = await supabase
              .from('employees')
              .insert([empRow])
              .select('id')
              .single()
            if (insErr) throw insErr
            for (const cr of customRows) {
              await supabase.from('employee_custom_data').insert(
                { employee_id: newEmp.id, field_name: cr.field_name, field_value: cr.field_value }
              )
            }
            added++
          }
        } catch (err: any) {
          errors.push(`行${i + 1} (${email}): ${err.message || '不明なエラー'}`)
        }
      }

      setImportResult({ added, updated, errors })
      fetchAll()
    } catch (err: any) {
      alert('CSVの読み込みに失敗しました: ' + err.message)
    } finally {
      setImporting(false)
    }
  }

  const handleSort = (key: string) => {
    if (sortKey === key) setSortOrder(p => p === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortOrder('asc') }
  }

  // ---- Filter group handlers ----
  const openFilterModal = () => {
    const init = filterGroups.length > 0
      ? filterGroups.map(g => ({ ...g, conditions: g.conditions.map(c => ({ ...c, values: [...c.values] })) }))
      : [mkGroup()]
    setTempFilterGroups(init)
    setTempJoinOps([...joinOps])
    setOpenValDrop(null)
    setShowFilterModal(true)
  }
  const applyFilters = () => { setFilterGroups(tempFilterGroups); setJoinOps(tempJoinOps); setShowFilterModal(false) }
  const clearAllFilters = () => { setFilterGroups([]); setJoinOps([]); setTempFilterGroups([]); setTempJoinOps([]); setShowFilterModal(false) }

  const updateCond = (gid: string, cid: string, patch: Partial<FilterCondition>) =>
    setTempFilterGroups(prev => prev.map(g => g.id !== gid ? g : {
      ...g, conditions: g.conditions.map(c => c.id !== cid ? c : { ...c, ...patch })
    }))

  const addCond = (gid: string) =>
    setTempFilterGroups(prev => prev.map(g => g.id !== gid ? g : { ...g, conditions: [...g.conditions, mkCond()] }))

  const removeCond = (gid: string, cid: string) =>
    setTempFilterGroups(prev => {
      const next = prev.map(g => g.id !== gid ? g : { ...g, conditions: g.conditions.filter(c => c.id !== cid) }).filter(g => g.conditions.length > 0)
      setTempJoinOps(jo => jo.slice(0, Math.max(0, next.length - 1)))
      return next
    })

  const addGroup = () => { setTempFilterGroups(prev => [...prev, mkGroup()]); setTempJoinOps(prev => [...prev, 'or']) }

  const removeGroup = (gid: string) =>
    setTempFilterGroups(prev => {
      const idx = prev.findIndex(g => g.id === gid)
      const next = prev.filter(g => g.id !== gid)
      setTempJoinOps(jo => { const j = [...jo]; j.splice(Math.max(0, idx - 1), 1); return j.slice(0, Math.max(0, next.length - 1)) })
      return next
    })

  const toggleJoinOp = (i: number) => setTempJoinOps(prev => prev.map((op, idx) => idx === i ? (op === 'and' ? 'or' : 'and') : op))

  const toggleCondValue = (gid: string, cid: string, value: string) => {
    const g = tempFilterGroups.find(g => g.id === gid)
    const c = g?.conditions.find(c => c.id === cid)
    const cur = c?.values || []
    updateCond(gid, cid, { values: cur.includes(value) ? cur.filter(v => v !== value) : [...cur, value] })
  }

  const getFieldOptions = (fieldKey: string) => columns.find(c => c.key === fieldKey)?.filterValues || []

  // ---- Column modal handlers ----
  const openColumnModal = () => { setTempCols(columns.map(c => ({ ...c }))); setColSearch(''); setShowColumnModal(true) }
  const applyColumns = () => { setColumns(tempCols); setShowColumnModal(false) }
  const colMoveToVisible = (key: string) => setTempCols(prev => prev.map(c => c.key === key ? { ...c, visible: true } : c))
  const colMoveToHidden = (key: string) => { if (!FIXED_COL_KEYS.has(key)) setTempCols(prev => prev.map(c => c.key === key ? { ...c, visible: false } : c)) }
  const colMoveUp = (key: string) =>
    setTempCols(prev => {
      const vis = prev.filter(c => c.visible)
      const idx = vis.findIndex(c => c.key === key)
      if (idx <= 0) return prev
      const res = [...prev]
      const ai = res.findIndex(c => c.key === key)
      const bi = res.findIndex(c => c.key === vis[idx - 1].key)
      ;[res[ai], res[bi]] = [res[bi], res[ai]]
      return res
    })
  const colMoveDown = (key: string) =>
    setTempCols(prev => {
      const vis = prev.filter(c => c.visible)
      const idx = vis.findIndex(c => c.key === key)
      if (idx >= vis.length - 1) return prev
      const res = [...prev]
      const ai = res.findIndex(c => c.key === key)
      const bi = res.findIndex(c => c.key === vis[idx + 1].key)
      ;[res[ai], res[bi]] = [res[bi], res[ai]]
      return res
    })

  const toggleColumn = (key: string) => {
    setColumns(prev => prev.map(c => c.key === key ? { ...c, visible: !c.visible } : c))
  }

  const handleDeleteClick = (emp: Employee) => { setSelectedEmployee(emp); setShowDeleteConfirm(true) }

  const handleConfirmDelete = async () => {
    if (!selectedEmployee) return
    const eid = selectedEmployee.id
    try {
      // 関連テーブルを先に削除（外部キー制約対策）
      await Promise.all([
        supabase.from('employee_change_logs').delete().eq('employee_id', eid),
        supabase.from('employee_custom_data').delete().eq('employee_id', eid),
        supabase.from('workflow_requests').delete().eq('employee_id', eid),
        supabase.from('documents').delete().eq('employee_id', eid),
        supabase.from('my_numbers').delete().eq('employee_id', eid),
        supabase.from('family_members').delete().eq('employee_id', eid),
        supabase.from('employee_invitations').delete().eq('email', selectedEmployee.email || ''),
      ])
      const { error } = await supabase.from('employees').delete().eq('id', eid)
      if (error) throw error

      // Supabase Auth ユーザーも削除（同じメールで再招待できるようにする）
      const authUserId = selectedEmployee.auth_user_id
      if (authUserId) {
        await fetch('/api/delete-auth-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ auth_user_id: authUserId }),
        }).catch(e => console.warn('Auth削除失敗（無視）:', e))
      }

      alert('従業員を削除しました')
      setShowDeleteConfirm(false)
      fetchAll()
    } catch (e) {
      console.error('削除エラー:', e)
      alert('従業員の削除に失敗しました')
    }
  }

  const matchCond = (emp: Employee, cond: FilterCondition): boolean => {
    const val = String(emp[cond.field] ?? '')
    if (cond.op === 'empty') return !val
    if (cond.op === 'notempty') return !!val
    if (cond.op === 'eq') return cond.values.length === 0 || cond.values.includes(val)
    if (cond.op === 'neq') return cond.values.length === 0 || !cond.values.includes(val)
    return true
  }
  const matchGroup = (emp: Employee, g: FilterGroup) => g.conditions.every(c => !c.field || matchCond(emp, c))

  const filteredEmployees = employees
    .filter(emp => {
      const bizName = `${emp.business_last_name || ''} ${emp.business_first_name || ''}`.trim()
      const matchSearch = !searchTerm || emp.name.includes(searchTerm) || bizName.includes(searchTerm) || emp.email.includes(searchTerm) || (emp.department || '').includes(searchTerm)
      if (!matchSearch) return false
      if (filterGroups.length === 0) return true
      let result = matchGroup(emp, filterGroups[0])
      for (let i = 1; i < filterGroups.length; i++) {
        const gr = matchGroup(emp, filterGroups[i])
        result = joinOps[i - 1] === 'and' ? result && gr : result || gr
      }
      return result
    })
    .sort((a, b) => {
      if (!sortKey) return 0
      const av = String(a[sortKey] || ''), bv = String(b[sortKey] || '')
      return sortOrder === 'asc' ? av.localeCompare(bv, 'ja') : bv.localeCompare(av, 'ja')
    })

  const activeFilterCount = filterGroups.reduce((acc, g) => acc + g.conditions.filter(c => c.field).length, 0)
  const visibleColumns = columns.filter(c => c.visible)
  const filterableColumns = columns.filter(c => c.filterable && c.filterValues.length > 0)

  if (loading) return (
    <div style={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: '2rem', color: '#666' }}>読み込み中...</div>
    </div>
  )

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f5f7fa' }}>
      <Sidebar />
      <div style={{ flex: 1, padding: '3rem' }}>

        {/* ヘッダー */}
        <div style={{ background: 'white', padding: '2rem 3rem', borderRadius: '2rem', marginBottom: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ fontSize: '3rem', fontWeight: 900, color: '#333' }}>従業員管理</h1>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button onClick={() => router.push('/dashboard/employees/new')} style={{ padding: '1rem 2rem', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', color: 'white', borderRadius: '1rem', border: 'none', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>➕ 新規追加</button>
            <Link href="/dashboard" style={{ padding: '1rem 2rem', background: '#e5e7eb', color: '#333', borderRadius: '1rem', textDecoration: 'none', fontSize: '1.4rem', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>← 戻る</Link>
          </div>
        </div>

        {/* ステータスサマリーバー */}
        {!loading && (
          <div style={{ display: 'flex', gap: '1.5rem', marginBottom: '2rem' }}>
            {[
              { label: '在籍', color: '#10b981', bg: '#d1fae5', value: employees.filter(e => e.status === '在籍').length },
              { label: '休職', color: '#f59e0b', bg: '#fef3c7', value: employees.filter(e => e.status === '休職').length },
              { label: '退職', color: '#ef4444', bg: '#fee2e2', value: employees.filter(e => e.status === '退職').length },
              { label: '合計', color: '#6b7280', bg: '#f3f4f6', value: employees.length },
            ].map(s => (
              <div key={s.label} style={{ flex: 1, background: s.bg, borderRadius: '1.2rem', padding: '1.2rem 2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '1.4rem', fontWeight: 700, color: s.color }}>{s.label}</span>
                <span style={{ fontSize: '2.4rem', fontWeight: 900, color: s.color }}>{s.value}<span style={{ fontSize: '1.2rem', fontWeight: 600 }}>名</span></span>
              </div>
            ))}
          </div>
        )}

        {/* 検索・ツールバー */}
        <div style={{ background: 'white', padding: '2rem 2.5rem', borderRadius: '2rem', marginBottom: '1.5rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            <input type="text" placeholder="🔍  名前、メール、部署で検索" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} style={{ flex: 1, padding: '1rem 1.5rem', fontSize: '1.5rem', border: '2px solid #e5e7eb', borderRadius: '0.8rem', outline: 'none' }} />
            <button onClick={fetchAll} style={{ padding: '1rem 1.8rem', background: 'white', color: '#667eea', border: '2px solid #667eea', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer', whiteSpace: 'nowrap' }}>🔄 更新</button>
          </div>
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1.2rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button onClick={openFilterModal} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.8rem 1.5rem', background: activeFilterCount > 0 ? '#eef2ff' : 'white', color: activeFilterCount > 0 ? '#4f46e5' : '#555', border: `2px solid ${activeFilterCount > 0 ? '#818cf8' : '#d1d5db'}`, borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              ▼ フィルター
              {activeFilterCount > 0 && <span style={{ background: '#4f46e5', color: 'white', borderRadius: '9999px', padding: '0.1rem 0.7rem', fontSize: '1.2rem', fontWeight: 'bold' }}>{activeFilterCount}</span>}
            </button>
            <button onClick={openColumnModal} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.8rem 1.5rem', background: 'white', color: '#555', border: '2px solid #d1d5db', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>☰ 表示項目</button>
            {/* CSV ボタン */}
            <button onClick={() => { setImportResult(null); setShowCsvModal(true) }} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.8rem 1.5rem', background: 'white', color: '#059669', border: '2px solid #6ee7b7', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              📊 CSV
            </button>
            <div style={{ display: 'flex', border: '2px solid #d1d5db', borderRadius: '0.8rem', overflow: 'hidden' }}>
              <button onClick={() => setDateMode('seireki')} style={{ padding: '0.8rem 1.4rem', background: dateMode === 'seireki' ? '#667eea' : 'white', color: dateMode === 'seireki' ? 'white' : '#555', border: 'none', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>西暦</button>
              <button onClick={() => setDateMode('wareki')} style={{ padding: '0.8rem 1.4rem', background: dateMode === 'wareki' ? '#667eea' : 'white', color: dateMode === 'wareki' ? 'white' : '#555', border: 'none', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>和暦</button>
            </div>
            {sortKey && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.8rem 1.2rem', background: '#f0fdf4', border: '2px solid #10b981', borderRadius: '0.8rem', fontSize: '1.3rem', color: '#065f46', fontWeight: 600 }}>
                ↕ {columns.find(c => c.key === sortKey)?.label} {sortOrder === 'asc' ? '昇順' : '降順'}
                <button onClick={() => setSortKey('')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#065f46', fontSize: '1.4rem', padding: 0 }}>×</button>
              </div>
            )}
          </div>
          {activeFilterCount > 0 && (
            <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', marginTop: '1rem', alignItems: 'center' }}>
              <span style={{ fontSize: '1.3rem', color: '#666', fontWeight: 600 }}>フィルター適用中:</span>
              {filterGroups.map((g, gi) => g.conditions.filter(c => c.field).map((c, ci) => {
                const col = columns.find(col => col.key === c.field)
                const label = c.values.length > 0 ? `${col?.label} ${OP_LABELS[c.op]} ${c.values.join(', ')}` : `${col?.label} ${OP_LABELS[c.op]}`
                return (
                  <span key={`${g.id}-${c.id}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.4rem 1rem', background: '#eef2ff', color: '#4f46e5', border: '1px solid #c7d2fe', borderRadius: '9999px', fontSize: '1.3rem', fontWeight: 600 }}>
                    {label}
                  </span>
                )
              }))}
              <button onClick={clearAllFilters} style={{ padding: '0.4rem 1rem', background: 'none', color: '#ef4444', border: '1px solid #fca5a5', borderRadius: '9999px', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer' }}>すべてクリア</button>
            </div>
          )}
        </div>

        {/* テーブル */}
        <div style={{ background: 'white', borderRadius: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', overflowX: 'auto', overflowY: 'visible' }}>
          <table style={{ borderCollapse: 'collapse', minWidth: '100%', tableLayout: 'auto' }}>
            <thead>
              <tr style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white' }}>
                {visibleColumns.map(col => (
                  <th key={col.key} style={{ ...thStyle, width: col.width, cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort(col.key)}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {col.label}
                      <span style={{ fontSize: '1.1rem', opacity: sortKey === col.key ? 1 : 0.35 }}>
                        {sortKey === col.key && sortOrder === 'desc' ? '▼' : '▲'}
                      </span>
                    </div>
                  </th>
                ))}
                <th style={thStyle}>詳細</th>
                <th style={thStyle}>編集</th>
                <th style={thStyle}>削除</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp, idx) => (
                <tr key={emp.id}
                  onMouseEnter={() => setHoveredRow(emp.id)}
                  onMouseLeave={() => setHoveredRow(null)}
                  style={{ background: hoveredRow === emp.id ? '#f0f4ff' : idx % 2 === 0 ? '#f9fafb' : 'white', transition: 'background 0.15s' }}>
                  {visibleColumns.map(col => (
                    <td key={col.key} style={tdStyle}>
                      {col.key === 'employee_number' ? (
                        <span style={{ fontWeight: 600, color: '#6b7280', fontFamily: 'monospace', fontSize: '1.3rem' }}>
                          {emp.employee_number || String(emp.id).padStart(4, '0')}
                        </span>
                      ) : col.key === 'name' ? (
                        (() => {
                          const bizLast = emp.business_last_name || ''
                          const bizFirst = emp.business_first_name || ''
                          const bizFullName = (bizLast || bizFirst) ? `${bizLast} ${bizFirst}`.trim() : ''
                          const displayName = bizFullName || emp.name || ''
                          return (
                            <Link href={`/dashboard/employees/${emp.id}`} style={{ display: 'flex', alignItems: 'center', gap: '1rem', textDecoration: 'none' }}>
                              <div style={{ width: '3.2rem', height: '3.2rem', borderRadius: '50%', background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', fontWeight: 900, flexShrink: 0 }}>
                                {(emp.last_name || emp.name || '?').charAt(0)}
                              </div>
                              <div>
                                <div style={{ fontWeight: 700, color: '#667eea' }}>{displayName}</div>
                              </div>
                            </Link>
                          )
                        })()
                      ) : col.key === 'status' ? (
                        (() => {
                          const s = emp.status || '在籍'
                          const bg = s === '在籍' ? '#d1fae5' : s === '休職' ? '#fef3c7' : '#fee2e2'
                          const color = s === '在籍' ? '#065f46' : s === '休職' ? '#92400e' : '#991b1b'
                          return <span style={{ padding: '0.4rem 1rem', background: bg, color, borderRadius: '9999px', fontSize: '1.2rem', fontWeight: 'bold' }}>{s}</span>
                        })()
                      ) : col.key === 'join_date' ? (
                        formatDate(emp[col.key], dateMode)
                      ) : col.key === 'tenure_years' ? (
                        calcTenure(emp.join_date)
                      ) : (
                        emp[col.key] ?? '-'
                      )}
                    </td>
                  ))}
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <button onClick={() => router.push(`/dashboard/employees/${emp.id}`)} style={{ padding: '0.6rem 1.2rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 'bold' }}>詳細</button>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <button onClick={() => router.push(`/dashboard/employees/${emp.id}/edit`)} style={{ padding: '0.6rem 1.2rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 'bold' }}>編集</button>
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>
                    <button onClick={() => handleDeleteClick(emp)} style={{ padding: '0.6rem 1.2rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.6rem', fontSize: '1.2rem', cursor: 'pointer', fontWeight: 'bold' }}>削除</button>
                  </td>
                </tr>
              ))}
              {filteredEmployees.length === 0 && (
                <tr><td colSpan={visibleColumns.length + 3} style={{ padding: '4rem', textAlign: 'center', color: '#999', fontSize: '1.6rem' }}>該当する従業員が見つかりませんでした</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: '1.5rem', textAlign: 'center', fontSize: '1.5rem', color: '#666', fontWeight: 600 }}>
          {filteredEmployees.length}件 / 全{employees.length}件
          {activeFilterCount > 0 && ` (${activeFilterCount}個のフィルタ適用中)`}
        </div>
      </div>

      {/* フィルターモーダル (SmartHR style) */}
      {showFilterModal && (
        <div style={overlayStyle} onClick={() => setOpenValDrop(null)}>
          <div style={{ ...modalStyle, maxWidth: '860px' }} onClick={e => e.stopPropagation()}>
            <div style={modalHeaderStyle}>
              <h2 style={modalTitleStyle}>フィルター設定</h2>
              <button onClick={() => setShowFilterModal(false)} style={closeBtn}>×</button>
            </div>
            <div style={{ padding: '2rem 2.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {tempFilterGroups.map((grp, gi) => (
                <div key={grp.id}>
                  {/* join op between groups */}
                  {gi > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1rem' }}>
                      <button onClick={() => toggleJoinOp(gi - 1)} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.4rem 1.2rem', background: 'white', border: '1px solid #d1d5db', borderRadius: '0.6rem', fontSize: '1.3rem', fontWeight: 600, cursor: 'pointer', color: '#374151' }}>
                        {tempJoinOps[gi - 1] || 'or'} <span style={{ fontSize: '1rem', color: '#9ca3af' }}>▼</span>
                      </button>
                    </div>
                  )}
                  {/* group card */}
                  <div style={{ border: '1px solid #e5e7eb', borderRadius: '1rem', padding: '1.5rem', background: '#fafafa', position: 'relative' }}>
                    {tempFilterGroups.length > 1 && (
                      <button onClick={() => removeGroup(grp.id)} style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af', fontSize: '1.6rem', lineHeight: 1 }}>×</button>
                    )}
                    {grp.conditions.map((cond, ci) => (
                      <div key={cond.id} style={{ display: 'flex', gap: '0.8rem', alignItems: 'flex-start', marginBottom: ci < grp.conditions.length - 1 ? '1rem' : 0 }}>
                        {/* Field selector */}
                        <div style={{ flex: '0 0 180px' }}>
                          <select
                            value={cond.field}
                            onChange={e => { updateCond(grp.id, cond.id, { field: e.target.value, values: [], op: 'eq' }); setOpenValDrop(null) }}
                            style={{ width: '100%', padding: '0.8rem 1rem', border: '1px solid #d1d5db', borderRadius: '0.6rem', fontSize: '1.4rem', background: 'white', cursor: 'pointer', outline: 'none' }}
                          >
                            <option value="">項目を選択</option>
                            {columns.map(col => <option key={col.key} value={col.key}>{col.label}</option>)}
                          </select>
                        </div>
                        {/* Operator selector */}
                        <div style={{ flex: '0 0 160px' }}>
                          {cond.field ? (
                            <select
                              value={cond.op}
                              onChange={e => updateCond(grp.id, cond.id, { op: e.target.value as FilterOp, values: [] })}
                              style={{ width: '100%', padding: '0.8rem 1rem', border: '1px solid #d1d5db', borderRadius: '0.6rem', fontSize: '1.4rem', background: 'white', cursor: 'pointer', outline: 'none' }}
                            >
                              {(Object.entries(OP_LABELS) as [FilterOp, string][]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                          ) : <div style={{ width: '100%', padding: '0.8rem 1rem', border: '1px solid #e5e7eb', borderRadius: '0.6rem', fontSize: '1.4rem', background: '#f3f4f6', color: '#9ca3af' }}>条件</div>}
                        </div>
                        {/* Value input */}
                        <div style={{ flex: 1, position: 'relative' }}>
                          {cond.field && cond.op !== 'empty' && cond.op !== 'notempty' ? (
                            (() => {
                              const opts = getFieldOptions(cond.field)
                              const hasOpts = opts.length > 0
                              return hasOpts ? (
                                // ---- Select field: dropdown ----
                                <>
                                  <div
                                    onClick={e => { e.stopPropagation(); setOpenValDrop(openValDrop === cond.id ? null : cond.id) }}
                                    style={{ minHeight: '3.8rem', padding: '0.5rem 0.8rem', border: `1px solid ${openValDrop === cond.id ? '#4f46e5' : '#d1d5db'}`, borderRadius: '0.6rem', background: 'white', cursor: 'pointer', display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}
                                  >
                                    {cond.values.length === 0 && <span style={{ color: '#9ca3af', fontSize: '1.4rem' }}>値を選択…</span>}
                                    {cond.values.map(v => (
                                      <span key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.2rem 0.8rem', background: '#eef2ff', color: '#4f46e5', borderRadius: '9999px', fontSize: '1.3rem', fontWeight: 600 }}>
                                        {v}
                                        <span onClick={ev => { ev.stopPropagation(); toggleCondValue(grp.id, cond.id, v) }} style={{ cursor: 'pointer', fontSize: '1.2rem', color: '#818cf8' }}>×</span>
                                      </span>
                                    ))}
                                  </div>
                                  {openValDrop === cond.id && (
                                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'white', border: '1px solid #e5e7eb', borderRadius: '0.6rem', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', zIndex: 100, maxHeight: '200px', overflowY: 'auto', marginTop: '4px' }}>
                                      {opts.map(opt => (
                                        <div key={opt} onClick={e => { e.stopPropagation(); toggleCondValue(grp.id, cond.id, opt) }}
                                          style={{ padding: '0.9rem 1.2rem', fontSize: '1.4rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.8rem', background: cond.values.includes(opt) ? '#eef2ff' : 'white', color: cond.values.includes(opt) ? '#4f46e5' : '#374151' }}>
                                          <span style={{ width: '1.6rem', height: '1.6rem', border: `2px solid ${cond.values.includes(opt) ? '#4f46e5' : '#d1d5db'}`, borderRadius: '0.3rem', background: cond.values.includes(opt) ? '#4f46e5' : 'white', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem', color: 'white', flexShrink: 0 }}>
                                            {cond.values.includes(opt) ? '✓' : ''}
                                          </span>
                                          {opt}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </>
                              ) : (
                                // ---- Text field: free input ----
                                <div style={{ minHeight: '3.8rem', padding: '0.4rem 0.6rem', border: '1px solid #d1d5db', borderRadius: '0.6rem', background: 'white', display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                                  {cond.values.map(v => (
                                    <span key={v} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', padding: '0.2rem 0.8rem', background: '#eef2ff', color: '#4f46e5', borderRadius: '9999px', fontSize: '1.3rem', fontWeight: 600 }}>
                                      {v}
                                      <span onClick={() => toggleCondValue(grp.id, cond.id, v)} style={{ cursor: 'pointer', fontSize: '1.2rem', color: '#818cf8' }}>×</span>
                                    </span>
                                  ))}
                                  <input
                                    type="text"
                                    placeholder={cond.values.length === 0 ? '値を入力してEnterで確定' : '追加入力…'}
                                    value={condInputText[cond.id] || ''}
                                    onChange={e => setCondInputText(prev => ({ ...prev, [cond.id]: e.target.value }))}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault()
                                        const val = (condInputText[cond.id] || '').trim()
                                        if (val) { toggleCondValue(grp.id, cond.id, val); setCondInputText(prev => ({ ...prev, [cond.id]: '' })) }
                                      }
                                    }}
                                    style={{ flex: 1, minWidth: '120px', border: 'none', outline: 'none', fontSize: '1.4rem', padding: '0.2rem 0.4rem', background: 'transparent' }}
                                  />
                                </div>
                              )
                            })()
                          ) : (
                            <div style={{ padding: '0.8rem 1rem', border: '1px solid #e5e7eb', borderRadius: '0.6rem', background: '#f3f4f6', color: '#9ca3af', fontSize: '1.4rem' }}>
                              {!cond.field ? '項目を先に選択' : '条件に値は不要です'}
                            </div>
                          )}
                        </div>
                        {/* Remove condition */}
                        <button onClick={() => removeCond(grp.id, cond.id)} style={{ flexShrink: 0, background: 'none', border: '1px solid #e5e7eb', borderRadius: '0.6rem', width: '3.6rem', height: '3.8rem', cursor: 'pointer', color: '#9ca3af', fontSize: '1.6rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
                      </div>
                    ))}
                    <button onClick={() => addCond(grp.id)} style={{ marginTop: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', color: '#4f46e5', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer', padding: '0.4rem 0' }}>
                      ＋ 条件を追加
                    </button>
                  </div>
                </div>
              ))}
              <button onClick={addGroup} style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.8rem 1.5rem', background: 'white', border: '1px dashed #d1d5db', borderRadius: '0.8rem', color: '#374151', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>
                ＋ フィルターの条件を追加
              </button>
            </div>
            <div style={modalFooterStyle}>
              <button onClick={clearAllFilters} style={{ padding: '1rem 2rem', background: 'none', color: '#ef4444', border: '2px solid #fca5a5', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>すべてクリア</button>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={() => setShowFilterModal(false)} style={{ padding: '1rem 2rem', background: 'white', color: '#555', border: '2px solid #d1d5db', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>キャンセル</button>
                <button onClick={applyFilters} style={{ padding: '1rem 2.5rem', background: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>適用</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 表示項目モーダル (SmartHR style) */}
      {showColumnModal && (() => {
        const hiddenCols = tempCols.filter(c => !c.visible && (
          c.label.toLowerCase().includes(colSearch.toLowerCase()) ||
          (c.categoryLabel || '').toLowerCase().includes(colSearch.toLowerCase())
        ))
        const visibleCols = tempCols.filter(c => c.visible)
        return (
          <div style={overlayStyle}>
            <div style={{ ...modalStyle, maxWidth: '860px' }}>
              <div style={modalHeaderStyle}>
                <h2 style={modalTitleStyle}>表示項目の設定</h2>
                <button onClick={() => setShowColumnModal(false)} style={closeBtn}>×</button>
              </div>
              <div style={{ padding: '2rem 2.5rem', display: 'flex', gap: '1.5rem', minHeight: '380px' }}>
                {/* Left: hidden columns */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', border: '1px solid #e5e7eb', borderRadius: '0.8rem', overflow: 'hidden' }}>
                  <div style={{ padding: '1rem', borderBottom: '1px solid #e5e7eb', background: '#f9fafb' }}>
                    <div style={{ fontSize: '1.3rem', fontWeight: 600, color: '#6b7280', marginBottom: '0.6rem' }}>すべての項目</div>
                    <input type="text" placeholder="🔍 検索" value={colSearch} onChange={e => setColSearch(e.target.value)}
                      style={{ width: '100%', padding: '0.6rem 0.8rem', border: '1px solid #d1d5db', borderRadius: '0.5rem', fontSize: '1.3rem', outline: 'none', boxSizing: 'border-box' }} />
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto' }}>
                    {hiddenCols.length === 0
                      ? <div style={{ padding: '2rem', textAlign: 'center', color: '#9ca3af', fontSize: '1.3rem' }}>項目がありません</div>
                      : hiddenCols.map(col => (
                        <div key={col.key} onClick={() => colMoveToVisible(col.key)}
                          style={{ padding: '0.8rem 1.2rem', fontSize: '1.4rem', cursor: 'pointer', color: '#374151', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span style={{ color: '#9ca3af', fontSize: '1.2rem', flexShrink: 0 }}>＋</span>
                          <div>
                            {col.categoryLabel && (
                              <div style={{ fontSize: '1.1rem', color: '#9ca3af', lineHeight: 1.3 }}>{col.categoryLabel}</div>
                            )}
                            <div style={{ lineHeight: 1.4 }}>{col.label}</div>
                          </div>
                        </div>
                      ))
                    }
                  </div>
                </div>

                {/* Center arrows */}
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '0.8rem' }}>
                  <button style={{ width: '3rem', height: '3rem', border: '1px solid #d1d5db', borderRadius: '0.5rem', background: 'white', cursor: 'pointer', fontSize: '1.4rem', color: '#374151', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
                  <button style={{ width: '3rem', height: '3rem', border: '1px solid #d1d5db', borderRadius: '0.5rem', background: 'white', cursor: 'pointer', fontSize: '1.4rem', color: '#374151', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
                </div>

                {/* Right: visible columns */}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', border: '1px solid #e5e7eb', borderRadius: '0.8rem', overflow: 'hidden' }}>
                  <div style={{ padding: '1rem', borderBottom: '1px solid #e5e7eb', background: '#f9fafb' }}>
                    <div style={{ fontSize: '1.3rem', fontWeight: 600, color: '#6b7280' }}>表示項目</div>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto' }}>
                    {visibleCols.map((col, idx) => {
                      const isFixed = FIXED_COL_KEYS.has(col.key)
                      return (
                        <div key={col.key}
                          style={{ padding: '0.9rem 1.2rem', fontSize: '1.4rem', color: isFixed ? '#9ca3af' : '#374151', borderBottom: '1px solid #f3f4f6', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <div style={{ flex: 1 }}>
                            {col.categoryLabel && (
                              <div style={{ fontSize: '1.1rem', color: '#9ca3af', lineHeight: 1.3 }}>{col.categoryLabel}</div>
                            )}
                            <div style={{ lineHeight: 1.4 }}>{col.label}{isFixed && <span style={{ fontSize: '1.1rem', color: '#c4b5fd', marginLeft: '0.4rem' }}>(固定)</span>}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            <button onClick={() => colMoveUp(col.key)} disabled={idx === 0} style={{ width: '2.4rem', height: '2.4rem', border: '1px solid #e5e7eb', borderRadius: '0.4rem', background: 'white', cursor: idx === 0 ? 'default' : 'pointer', color: idx === 0 ? '#d1d5db' : '#374151', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>▲</button>
                            <button onClick={() => colMoveDown(col.key)} disabled={idx === visibleCols.length - 1} style={{ width: '2.4rem', height: '2.4rem', border: '1px solid #e5e7eb', borderRadius: '0.4rem', background: 'white', cursor: idx === visibleCols.length - 1 ? 'default' : 'pointer', color: idx === visibleCols.length - 1 ? '#d1d5db' : '#374151', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>▼</button>
                            {!isFixed && <button onClick={() => colMoveToHidden(col.key)} style={{ width: '2.4rem', height: '2.4rem', border: '1px solid #e5e7eb', borderRadius: '0.4rem', background: 'white', cursor: 'pointer', color: '#9ca3af', fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
              <div style={modalFooterStyle}>
                <div />
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <button onClick={() => setShowColumnModal(false)} style={{ padding: '1rem 2rem', background: 'white', color: '#555', border: '2px solid #d1d5db', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 600, cursor: 'pointer' }}>キャンセル</button>
                  <button onClick={applyColumns} style={{ padding: '1rem 2.5rem', background: '#4f46e5', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>適用</button>
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* CSV モーダル */}
      {showCsvModal && (
        <div style={overlayStyle}>
          <div style={{ ...modalStyle, maxWidth: '560px' }}>
            <div style={modalHeaderStyle}>
              <h2 style={modalTitleStyle}>📊 CSV エクスポート / インポート</h2>
              <button onClick={() => setShowCsvModal(false)} style={closeBtn}>×</button>
            </div>
            <div style={{ padding: '2rem 2.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>

              {/* エクスポートセクション */}
              <div>
                <h3 style={{ fontSize: '1.7rem', fontWeight: 'bold', color: '#111', marginBottom: '1rem' }}>⬇️ エクスポート</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ padding: '1.5rem 2rem', border: '2px solid #d1fae5', borderRadius: '1rem', background: '#f0fdf4' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#065f46', marginBottom: '0.4rem' }}>現在の表示設定でエクスポート</div>
                    <div style={{ fontSize: '1.3rem', color: '#6b7280', marginBottom: '1.2rem' }}>フィルター・表示項目の設定を反映（{filteredEmployees.length}件）</div>
                    <button onClick={() => exportCsv('current')} style={{ padding: '0.8rem 2rem', background: '#059669', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
                      ダウンロード
                    </button>
                  </div>
                  <div style={{ padding: '1.5rem 2rem', border: '2px solid #e5e7eb', borderRadius: '1rem', background: '#f9fafb' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#374151', marginBottom: '0.4rem' }}>全データをエクスポート</div>
                    <div style={{ fontSize: '1.3rem', color: '#6b7280', marginBottom: '1.2rem' }}>全項目・全従業員データ（{employees.length}件）</div>
                    <button onClick={() => exportCsv('all')} style={{ padding: '0.8rem 2rem', background: '#374151', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>
                      ダウンロード
                    </button>
                  </div>
                </div>
              </div>

              <div style={{ borderTop: '2px solid #f3f4f6' }} />

              {/* インポートセクション */}
              <div>
                <h3 style={{ fontSize: '1.7rem', fontWeight: 'bold', color: '#111', marginBottom: '0.5rem' }}>⬆️ インポート</h3>
                <p style={{ fontSize: '1.3rem', color: '#6b7280', marginBottom: '1.2rem' }}>
                  CSVファイルをアップロードして従業員情報を一括登録・更新します。<br />
                  メールアドレスが一致する場合は上書き更新、一致しない場合は新規追加されます。<br />
                  ※ エクスポートしたCSVをそのまま利用できます。
                </p>
                <input ref={importRef} type="file" accept=".csv" onChange={handleImportFile} style={{ display: 'none' }} />
                <button onClick={() => importRef.current?.click()} disabled={importing} style={{ padding: '1rem 2.5rem', background: importing ? '#9ca3af' : '#4f46e5', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.5rem', fontWeight: 'bold', cursor: importing ? 'not-allowed' : 'pointer' }}>
                  {importing ? '処理中...' : '📂 CSVファイルを選択'}
                </button>

                {/* インポート結果 */}
                {importResult && (
                  <div style={{ marginTop: '1.5rem', padding: '1.5rem', borderRadius: '1rem', background: importResult.errors.length > 0 ? '#fff7ed' : '#f0fdf4', border: `2px solid ${importResult.errors.length > 0 ? '#fdba74' : '#6ee7b7'}` }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#111', marginBottom: '0.8rem' }}>インポート完了</div>
                    <div style={{ fontSize: '1.4rem', color: '#065f46' }}>✅ 新規追加: {importResult.added}件</div>
                    <div style={{ fontSize: '1.4rem', color: '#1e40af' }}>🔄 上書き更新: {importResult.updated}件</div>
                    {importResult.errors.length > 0 && (
                      <div style={{ marginTop: '1rem' }}>
                        <div style={{ fontSize: '1.4rem', color: '#dc2626', fontWeight: 'bold' }}>⚠️ エラー: {importResult.errors.length}件</div>
                        <ul style={{ fontSize: '1.3rem', color: '#dc2626', paddingLeft: '1.5rem', marginTop: '0.5rem' }}>
                          {importResult.errors.map((e, i) => <li key={i}>{e}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div style={modalFooterStyle}>
              <button onClick={() => setShowCsvModal(false)} style={{ padding: '1rem 2.5rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.4rem', fontWeight: 'bold', cursor: 'pointer' }}>閉じる</button>
            </div>
          </div>
        </div>
      )}

      {/* 削除確認モーダル */}
      {showDeleteConfirm && selectedEmployee && (
        <div style={overlayStyle}>
          <div style={{ ...modalStyle, maxWidth: '480px' }}>
            <div style={{ padding: '3rem' }}>
              <h2 style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>削除の確認</h2>
              <p style={{ fontSize: '1.6rem', marginBottom: '2.5rem', color: '#374151' }}>
                <strong>{selectedEmployee.name}</strong> さんを削除してもよろしいですか？<br />
                <span style={{ color: '#ef4444', fontSize: '1.4rem' }}>この操作は取り消せません。</span>
              </p>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button onClick={handleConfirmDelete} style={{ flex: 1, padding: '1.2rem', background: '#ef4444', color: 'white', border: 'none', borderRadius: '0.8rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>削除する</button>
                <button onClick={() => setShowDeleteConfirm(false)} style={{ flex: 1, padding: '1.2rem', background: '#e5e7eb', color: '#333', border: 'none', borderRadius: '0.8rem', fontSize: '1.6rem', fontWeight: 'bold', cursor: 'pointer' }}>キャンセル</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


const thStyle: React.CSSProperties = { padding: '1.5rem', fontSize: '1.5rem', fontWeight: 'bold', textAlign: 'left', whiteSpace: 'nowrap' }
const tdStyle: React.CSSProperties = { padding: '1.5rem', fontSize: '1.4rem', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }
const overlayStyle: React.CSSProperties = { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }
const modalStyle: React.CSSProperties = { background: 'white', borderRadius: '1.5rem', width: '90%', maxHeight: '85vh', overflow: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }
const modalHeaderStyle: React.CSSProperties = { padding: '2rem 2.5rem', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'white', zIndex: 1 }
const modalTitleStyle: React.CSSProperties = { fontSize: '2rem', fontWeight: 'bold', color: '#111' }
const modalFooterStyle: React.CSSProperties = { padding: '1.5rem 2.5rem', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', bottom: 0, background: 'white' }
const closeBtn: React.CSSProperties = { background: 'none', border: 'none', fontSize: '2.4rem', cursor: 'pointer', color: '#666' }