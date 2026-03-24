'use client'

import { useEffect, useRef } from 'react'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  pulse: number
  pulseSpeed: number
}

interface DataFlow {
  x: number
  y: number
  speed: number
  length: number
  opacity: number
}

export default function BackgroundCanvas({ opacity = 0.35 }: { opacity?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const PARTICLE_COUNT = 70
    const MAX_DIST = 160
    const particles: Particle[] = []
    const dataFlows: DataFlow[] = []

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.random() * 2 + 0.8,
        pulse: Math.random() * Math.PI * 2,
        pulseSpeed: 0.02 + Math.random() * 0.02,
      })
    }

    // 縦に流れるデータストリーム（VR/AIデータフロー感）
    for (let i = 0; i < 15; i++) {
      dataFlows.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        speed: 0.5 + Math.random() * 1.5,
        length: 30 + Math.random() * 80,
        opacity: 0.1 + Math.random() * 0.2,
      })
    }

    let animId: number
    let frame = 0

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      frame++

      // データフロー（縦ライン）
      for (const df of dataFlows) {
        df.y += df.speed
        if (df.y > canvas.height + df.length) {
          df.y = -df.length
          df.x = Math.random() * canvas.width
        }
        const gradient = ctx.createLinearGradient(df.x, df.y - df.length, df.x, df.y)
        gradient.addColorStop(0, `rgba(180, 200, 255, 0)`)
        gradient.addColorStop(0.5, `rgba(200, 180, 255, ${df.opacity})`)
        gradient.addColorStop(1, `rgba(255, 255, 255, 0)`)
        ctx.beginPath()
        ctx.moveTo(df.x, df.y - df.length)
        ctx.lineTo(df.x, df.y)
        ctx.strokeStyle = gradient
        ctx.lineWidth = 1
        ctx.stroke()
      }

      // パーティクルと接続線
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        p.x += p.vx
        p.y += p.vy
        p.pulse += p.pulseSpeed

        if (p.x < 0 || p.x > canvas.width) p.vx *= -1
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1

        // 接続線（ニューラルネット感）
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j]
          const dx = p.x - p2.x
          const dy = p.y - p2.y
          const dist = Math.sqrt(dx * dx + dy * dy)

          if (dist < MAX_DIST) {
            const alpha = (1 - dist / MAX_DIST) * 0.25
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(p2.x, p2.y)
            ctx.strokeStyle = `rgba(210, 200, 255, ${alpha})`
            ctx.lineWidth = 0.6
            ctx.stroke()
          }
        }

        // パーティクル本体（ぱるすで明滅）
        const pulseAlpha = 0.5 + Math.sin(p.pulse) * 0.3
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4)
        glow.addColorStop(0, `rgba(220, 210, 255, ${pulseAlpha})`)
        glow.addColorStop(1, `rgba(180, 160, 255, 0)`)
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius * 4, 0, Math.PI * 2)
        ctx.fillStyle = glow
        ctx.fill()

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 255, ${pulseAlpha})`
        ctx.fill()
      }

      // 六角グリッド（VR空間感）- 一定間隔ごとに薄く描画
      if (frame % 2 === 0) {
        const hexSize = 60
        const hexH = hexSize * Math.sqrt(3)
        const hexW = hexSize * 2
        const cols = Math.ceil(canvas.width / (hexW * 0.75)) + 2
        const rows = Math.ceil(canvas.height / hexH) + 2

        ctx.strokeStyle = 'rgba(180, 160, 255, 0.05)'
        ctx.lineWidth = 0.5

        for (let row = -1; row < rows; row++) {
          for (let col = -1; col < cols; col++) {
            const cx = col * hexW * 0.75
            const cy = row * hexH + (col % 2 === 0 ? 0 : hexH / 2)
            ctx.beginPath()
            for (let k = 0; k < 6; k++) {
              const angle = (Math.PI / 180) * (60 * k - 30)
              const hx = cx + hexSize * Math.cos(angle)
              const hy = cy + hexSize * Math.sin(angle)
              if (k === 0) ctx.moveTo(hx, hy)
              else ctx.lineTo(hx, hy)
            }
            ctx.closePath()
            ctx.stroke()
          }
        }
      }

      animId = requestAnimationFrame(draw)
    }

    draw()

    return () => {
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(animId)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        opacity,
        pointerEvents: 'none',
        zIndex: 1,
      }}
    />
  )
}
