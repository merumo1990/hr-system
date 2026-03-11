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
    // A4コンテンツ幅(170mm@96dpi=643px)に固定 → table width:100% が正確にA4幅になる
    await page.setViewport({ width: 643, height: 909, deviceScaleFactor: 1 })
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' })

    const pdf = await page.pdf({
      format: 'A4',
      margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
      printBackground: true,
    })

    await browser.close()

    const safeFilename = encodeURIComponent(filename || 'document')
    return new NextResponse(pdf, {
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
