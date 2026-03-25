import { NextRequest, NextResponse } from 'next/server'
import puppeteer from 'puppeteer'

export async function POST(req: NextRequest) {
  try {
    const { htmlContent, filename } = await req.json()

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    })

    const page = await browser.newPage()
    // A4コンテンツ幅(190mm @96dpi≈718px)に固定 → 左右余白10mmで最大幅を確保
    await page.setViewport({ width: 718, height: 1016, deviceScaleFactor: 1 })
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' })

    const pdf = await page.pdf({
      format: 'A4',
      margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' },
      printBackground: true,
    })

    await browser.close()

    const safeFilename = encodeURIComponent(filename || 'document')
    return new NextResponse(pdf as unknown as BodyInit, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename*=UTF-8''${safeFilename}.pdf`,
      },
    })
  } catch (err) {
    console.error('[PDF generate]', err)
    return NextResponse.json({ error: 'PDF生成に失敗しました' }, { status: 500 })
  }
}
