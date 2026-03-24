'use client'

export default function VideoBackground({ overlayOpacity = 0.55 }: { overlayOpacity?: number }) {
  return (
    <div style={{
      position: 'absolute',
      inset: 0,
      zIndex: 0,
      overflow: 'hidden',
    }}>
      <video
        autoPlay
        muted
        loop
        playsInline
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center',
        }}
      >
        <source src="/bg-video.mp4" type="video/mp4" />
      </video>

      {/* 暗めのオーバーレイ（文字の視認性確保） */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: `linear-gradient(135deg, rgba(15, 12, 41, ${overlayOpacity}) 0%, rgba(48, 43, 99, ${overlayOpacity * 0.85}) 50%, rgba(36, 36, 62, ${overlayOpacity}) 100%)`,
      }} />
    </div>
  )
}
