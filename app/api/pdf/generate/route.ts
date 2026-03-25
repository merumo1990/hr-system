import { NextRequest, NextResponse } from 'next/server'

export const maxDuration = 60

export async function POST(req: NextRequest) {
  try {
    const { htmlContent, filename } = await req.json()

    let browser
    // Vercel本番環境では@sparticuz/chromiumを使用
    if (process.env.VERCEL) {
      const chromium = await import('@sparticuz/chromium')
      const puppeteerCore = await import('puppeteer-core')
      browser = await puppeteerCore.default.launch({
        args: chromium.default.args,
        executablePath: await chromium.default.executablePath(),
        headless: true,
      })
    } else {
      // ローカル開発環境では通常のpuppeteerを使用
      const puppeteer = await import('puppeteer')
      browser = await puppeteer.default.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      })
    }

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
    return new NextResponse(Buffer.from(pdf), {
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
