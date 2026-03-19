'use client'

import { useRef, useEffect } from 'react'

interface ImeInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function ImeInput({ value, onChange, ...props }: ImeInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const composingRef = useRef(false)

  // 外部からvalueが変わったとき（autoFillなど）のみDOMに反映する
  // compositing中は触らない（IMEセッションを壊すため）
  useEffect(() => {
    if (!composingRef.current && inputRef.current && inputRef.current.value !== value) {
      inputRef.current.value = value
    }
  }, [value])

  return (
    <input
      {...props}
      ref={inputRef}
      defaultValue={value}
      onChange={e => {
        if (!composingRef.current) {
          onChange(e.target.value)
        }
      }}
      onCompositionStart={() => { composingRef.current = true }}
      onCompositionEnd={e => {
        composingRef.current = false
        onChange((e.target as HTMLInputElement).value)
      }}
    />
  )
}

interface ImeTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function ImeTextarea({ value, onChange, ...props }: ImeTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const composingRef = useRef(false)

  useEffect(() => {
    if (!composingRef.current && textareaRef.current && textareaRef.current.value !== value) {
      textareaRef.current.value = value
    }
  }, [value])

  return (
    <textarea
      {...props}
      ref={textareaRef}
      defaultValue={value}
      onChange={e => {
        if (!composingRef.current) {
          onChange(e.target.value)
        }
      }}
      onCompositionStart={() => { composingRef.current = true }}
      onCompositionEnd={e => {
        composingRef.current = false
        onChange((e.target as HTMLTextAreaElement).value)
      }}
    />
  )
}
