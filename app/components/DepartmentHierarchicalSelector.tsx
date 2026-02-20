'use client'

import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'

interface Department {
  code: string
  level_1: string
  level_2: string
  level_3: string
  level_4: string
  full_name: string
}

interface DepartmentHierarchicalSelectorProps {
  value?: string
  onChange: (code: string, fullName: string) => void
  required?: boolean
}

export default function DepartmentHierarchicalSelector({
  value,
  onChange,
  required = false,
}: DepartmentHierarchicalSelectorProps) {
  const [departments, setDepartments] = useState<Department[]>([])
  const [level1Options, setLevel1Options] = useState<string[]>([])
  const [level2Options, setLevel2Options] = useState<string[]>([])
  const [level3Options, setLevel3Options] = useState<string[]>([])
  const [level4Options, setLevel4Options] = useState<string[]>([])

  const [selectedLevel1, setSelectedLevel1] = useState('')
  const [selectedLevel2, setSelectedLevel2] = useState('')
  const [selectedLevel3, setSelectedLevel3] = useState('')
  const [selectedLevel4, setSelectedLevel4] = useState('')

  // 部署マスタデータを取得
  useEffect(() => {
    fetchDepartments()
  }, [])

  // 初期値がある場合は選択状態を復元
  useEffect(() => {
    if (value && departments.length > 0) {
      const dept = departments.find(d => d.code === value)
      if (dept) {
        setSelectedLevel1(dept.level_1)
        if (dept.level_2) setSelectedLevel2(dept.level_2)
        if (dept.level_3) setSelectedLevel3(dept.level_3)
        if (dept.level_4) setSelectedLevel4(dept.level_4)
      }
    }
  }, [value, departments])

  // 第1階層の選択肢を更新
  useEffect(() => {
    if (departments.length > 0) {
      const uniqueLevel1 = [...new Set(departments.map(d => d.level_1))]
      setLevel1Options(uniqueLevel1)
    }
  }, [departments])

  // 第2階層の選択肢を更新
  useEffect(() => {
    if (selectedLevel1) {
      const filtered = departments.filter(d => d.level_1 === selectedLevel1)
      const uniqueLevel2 = [...new Set(filtered.map(d => d.level_2).filter(Boolean))]
      setLevel2Options(uniqueLevel2)
    } else {
      setLevel2Options([])
    }
  }, [selectedLevel1, departments])

  // 第3階層の選択肢を更新
  useEffect(() => {
    if (selectedLevel1 && selectedLevel2) {
      const filtered = departments.filter(
        d => d.level_1 === selectedLevel1 && d.level_2 === selectedLevel2
      )
      const uniqueLevel3 = [...new Set(filtered.map(d => d.level_3).filter(Boolean))]
      setLevel3Options(uniqueLevel3)
    } else {
      setLevel3Options([])
    }
  }, [selectedLevel1, selectedLevel2, departments])

  // 第4階層の選択肢を更新
  useEffect(() => {
    if (selectedLevel1 && selectedLevel2 && selectedLevel3) {
      const filtered = departments.filter(
        d =>
          d.level_1 === selectedLevel1 &&
          d.level_2 === selectedLevel2 &&
          d.level_3 === selectedLevel3
      )
      const uniqueLevel4 = [...new Set(filtered.map(d => d.level_4).filter(Boolean))]
      setLevel4Options(uniqueLevel4)
    } else {
      setLevel4Options([])
    }
  }, [selectedLevel1, selectedLevel2, selectedLevel3, departments])

  const fetchDepartments = async () => {
    try {
      const { data, error } = await supabase
        .from('department_master')
        .select('*')
        .eq('is_active', true)
        .order('code', { ascending: true })

      if (error) throw error
      setDepartments(data || [])
    } catch (error) {
      console.error('部署マスタの取得エラー:', error)
    }
  }

  const handleLevel1Change = (value: string) => {
    setSelectedLevel1(value)
    setSelectedLevel2('')
    setSelectedLevel3('')
    setSelectedLevel4('')
    updateParent(value, '', '', '')
  }

  const handleLevel2Change = (value: string) => {
    setSelectedLevel2(value)
    setSelectedLevel3('')
    setSelectedLevel4('')
    updateParent(selectedLevel1, value, '', '')
  }

  const handleLevel3Change = (value: string) => {
    setSelectedLevel3(value)
    setSelectedLevel4('')
    updateParent(selectedLevel1, selectedLevel2, value, '')
  }

  const handleLevel4Change = (value: string) => {
    setSelectedLevel4(value)
    updateParent(selectedLevel1, selectedLevel2, selectedLevel3, value)
  }

  const updateParent = (l1: string, l2: string, l3: string, l4: string) => {
    // 最も詳細な階層を選択した部署を見つける
    const dept = departments.find(d => {
      if (l4) return d.level_1 === l1 && d.level_2 === l2 && d.level_3 === l3 && d.level_4 === l4
      if (l3) return d.level_1 === l1 && d.level_2 === l2 && d.level_3 === l3 && !d.level_4
      if (l2) return d.level_1 === l1 && d.level_2 === l2 && !d.level_3
      if (l1) return d.level_1 === l1 && !d.level_2
      return false
    })

    if (dept) {
      onChange(dept.code, dept.full_name)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* 第1階層 */}
      <div>
        <label style={labelStyle}>
          会社 {required && <span style={{ color: '#ef4444' }}>*</span>}
        </label>
        <select
          value={selectedLevel1}
          onChange={(e) => handleLevel1Change(e.target.value)}
          style={selectStyle}
          required={required}
        >
          <option value="">選択してください</option>
          {level1Options.map(option => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      {/* 第2階層 */}
      {selectedLevel1 && level2Options.length > 0 && (
        <div>
          <label style={labelStyle}>本部</label>
          <select
            value={selectedLevel2}
            onChange={(e) => handleLevel2Change(e.target.value)}
            style={selectStyle}
          >
            <option value="">選択してください</option>
            {level2Options.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 第3階層 */}
      {selectedLevel2 && level3Options.length > 0 && (
        <div>
          <label style={labelStyle}>セクション</label>
          <select
            value={selectedLevel3}
            onChange={(e) => handleLevel3Change(e.target.value)}
            style={selectStyle}
          >
            <option value="">選択してください</option>
            {level3Options.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 第4階層 */}
      {selectedLevel3 && level4Options.length > 0 && (
        <div>
          <label style={labelStyle}>チーム</label>
          <select
            value={selectedLevel4}
            onChange={(e) => handleLevel4Change(e.target.value)}
            style={selectStyle}
          >
            <option value="">選択してください</option>
            {level4Options.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* 選択中の部署を表示 */}
      {selectedLevel1 && (
        <div style={{
          padding: '1rem',
          background: '#f0f9ff',
          border: '2px solid #0ea5e9',
          borderRadius: '0.8rem',
        }}>
          <div style={{ fontSize: '1.2rem', color: '#0369a1', marginBottom: '0.5rem' }}>
            選択中の部署:
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#0c4a6e' }}>
            {[selectedLevel1, selectedLevel2, selectedLevel3, selectedLevel4]
              .filter(Boolean)
              .join(' > ')}
          </div>
        </div>
      )}
    </div>
  )
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '1.4rem',
  fontWeight: 600,
  color: '#333',
  marginBottom: '0.5rem',
}

const selectStyle: React.CSSProperties = {
  width: '100%',
  padding: '1rem 1.2rem',
  fontSize: '1.5rem',
  border: '2px solid #e5e7eb',
  borderRadius: '0.8rem',
  outline: 'none',
  background: 'white',
}