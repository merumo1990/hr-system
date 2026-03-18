'use client'

import { useState, useRef, useEffect } from 'react'

interface ImeInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function ImeInput({ value, onChange, ...props }: ImeInputProps) {
  const [localValue, setLocalValue] = useState(value)
  const composingRef = useRef(false)

  useEffect(() => {
    if (!composingRef.current) {
      setLocalValue(value)
    }
  }, [value])

  return (
    <input
      {...props}
      value={localValue}
      onChange={e => {
        // IME変換中はReact stateを更新しない（DOM上書きでIMEが中断されるため）
        if (!composingRef.current) {
          setLocalValue(e.target.value)
          onChange(e.target.value)
        }
      }}
      onCompositionStart={() => { composingRef.current = true }}
      onCompositionEnd={e => {
        composingRef.current = false
        const val = (e.target as HTMLInputElement).value
        setLocalValue(val)
        onChange(val)
      }}
    />
  )
}

interface ImeTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function ImeTextarea({ value, onChange, ...props }: ImeTextareaProps) {
  const [localValue, setLocalValue] = useState(value)
  const composingRef = useRef(false)

  useEffect(() => {
    if (!composingRef.current) {
      setLocalValue(value)
    }
  }, [value])

  return (
    <textarea
      {...props}
      value={localValue}
      onChange={e => {
        // IME変換中はReact stateを更新しない（DOM上書きでIMEが中断されるため）
        if (!composingRef.current) {
          setLocalValue(e.target.value)
          onChange(e.target.value)
        }
      }}
      onCompositionStart={() => { composingRef.current = true }}
      onCompositionEnd={e => {
        composingRef.current = false
        const val = (e.target as HTMLTextAreaElement).value
        setLocalValue(val)
        onChange(val)
      }}
    />
  )
}
