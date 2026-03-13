import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

const SUPABASE_URL = 'https://hkqdymdvkfxhchvkslyo.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrcWR5bWR2a2Z4aGNodmtzbHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyNjE0NTksImV4cCI6MjA4NjgzNzQ1OX0.x4aWsD4f-p1pk_dSeqFt8FK427fshnWsI3S48va7lY0'

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: {
    user: 'cwuysk@gmail.com',
    pass: 'uaszcizevvcntihq',
  },
})

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get('origin') || request.headers.get('referer')?.replace(/\/$/, '') || 'http://localhost:3000'
    const { documentId, documentTitle, employeeId, employeeName, authToken } = await request.json()

    // 従業員のメールアドレスを取得
    const empRes = await fetch(
      `${SUPABASE_URL}/rest/v1/employees?id=eq.${employeeId}&select=email,last_name,first_name,name`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${authToken || SUPABASE_ANON_KEY}`,
        },
      }
    )
    const empData = await empRes.json()
    const employee = empData?.[0]

    if (!employee?.email) {
      return NextResponse.json({ error: '従業員のメールアドレスが見つかりません' }, { status: 400 })
    }

    const empName = employeeName || (employee.last_name ? `${employee.last_name} ${employee.first_name}` : employee.name) || '従業員'
    const requestedAt = new Date().toISOString()
    const consentUrl = `${origin}/consent/${documentId}`

    // メール送信
    await transporter.sendMail({
      from: '"IGNIS HR" <cwuysk@gmail.com>',
      to: employee.email,
      subject: `【IGNIS HR】書類への合意依頼：${documentTitle}`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Helvetica Neue', Arial, sans-serif; line-height: 1.8; color: #333; background: #f5f7fa; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; }
            .header h1 { margin: 0; font-size: 24px; font-weight: 900; }
            .content { padding: 40px 30px; }
            .content p { margin: 0 0 16px 0; font-size: 15px; }
            .doc-box { background: #f0f4ff; border-left: 4px solid #667eea; padding: 20px; margin: 24px 0; border-radius: 8px; }
            .doc-box .label { font-size: 12px; color: #667eea; font-weight: 700; text-transform: uppercase; margin-bottom: 6px; }
            .doc-box .title { font-size: 18px; font-weight: 800; color: #333; }
            .button { display: inline-block; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 16px 40px; text-decoration: none; border-radius: 12px; font-weight: bold; font-size: 17px; margin: 24px 0; box-shadow: 0 4px 15px rgba(16,185,129,0.4); }
            .notice { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 24px 0; border-radius: 8px; font-size: 14px; color: #92400e; }
            .footer { background: #f9fafb; padding: 24px 30px; text-align: center; color: #999; font-size: 13px; border-top: 1px solid #e5e7eb; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>✍️ 書類への合意依頼</h1>
            </div>
            <div class="content">
              <p>${empName} さん</p>
              <p>以下の書類について、合意のご確認をお願いいたします。</p>

              <div class="doc-box">
                <div class="label">書類名</div>
                <div class="title">📄 ${documentTitle}</div>
              </div>

              <p>下記のボタンから書類の内容をご確認の上、同意してください：</p>

              <center>
                <a href="${consentUrl}" class="button">✍️ 書類を確認して同意する</a>
              </center>

              <p>または以下のURLをブラウザで開いてください：<br>
              <a href="${consentUrl}" style="color:#667eea;word-break:break-all;">${consentUrl}</a></p>

              <div class="notice">
                ⚠️ このメールはIGNIS HRシステムから自動送信されています。
              </div>
            </div>
            <div class="footer">
              <strong>IGNIS HR</strong><br>
              依頼日時：${new Date(requestedAt).toLocaleString('ja-JP')}
            </div>
          </div>
        </body>
        </html>
      `,
    })

    // ステータスを合意待ちに更新
    const today = new Date().toISOString().split('T')[0]
    const patchHeaders = {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${authToken || SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    }
    await fetch(
      `${SUPABASE_URL}/rest/v1/documents?id=eq.${documentId}`,
      {
        method: 'PATCH',
        headers: patchHeaders,
        body: JSON.stringify({ status: '合意待ち', updated_date: today }),
      }
    )

    // requested_at 保存（カラム追加後に有効）
    await fetch(
      `${SUPABASE_URL}/rest/v1/documents?id=eq.${documentId}`,
      {
        method: 'PATCH',
        headers: patchHeaders,
        body: JSON.stringify({ requested_at: requestedAt }),
      }
    ).catch(() => {})

    return NextResponse.json({ success: true, requestedAt })
  } catch (error: unknown) {
    console.error('[send-document-consent]', error)
    const msg = error instanceof Error ? error.message : String(error)
    const isAuth = msg.includes('auth') || msg.includes('535') || msg.includes('credentials') || msg.includes('Username and Password')
    const detail = isAuth
      ? 'Gmailアプリパスワードが無効です。Googleアカウントでアプリパスワードを再発行してください。'
      : `メール送信に失敗しました: ${msg}`
    return NextResponse.json({ error: detail }, { status: 500 })
  }
}
