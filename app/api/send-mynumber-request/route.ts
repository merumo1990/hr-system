import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, name, message, token } = body

    const submitUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/mynumber-submit/${token}`

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'cwuysk@gmail.com',
        pass: 'uaszcizevvcntihq',
      },
    })

    await transporter.sendMail({
      from: '"HR System" <cwuysk@gmail.com>',
      to: email,
      subject: '【HR System】マイナンバーの提出依頼',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.8; color: #333; background-color: #f5f7fa; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 30px; text-align: center; }
            .header h1 { margin: 0; font-size: 28px; font-weight: 900; }
            .content { padding: 40px 30px; }
            .content p { margin: 0 0 20px 0; font-size: 16px; }
            .message-box { background: #f9fafb; border-left: 4px solid #667eea; padding: 20px; margin: 30px 0; border-radius: 8px; white-space: pre-line; font-size: 15px; line-height: 2; }
            .button { display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 16px 40px; text-decoration: none; border-radius: 12px; font-weight: bold; font-size: 16px; margin: 10px 0; }
            .warning-box { background: #fef2f2; border-left: 4px solid #ef4444; padding: 20px; margin: 30px 0; border-radius: 8px; }
            .warning-box h3 { margin: 0 0 10px 0; color: #991b1b; font-size: 16px; }
            .warning-box ul { margin: 0; padding-left: 20px; color: #7f1d1d; font-size: 14px; }
            .note { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 8px; font-size: 14px; color: #92400e; }
            .footer { background: #f9fafb; padding: 30px; text-align: center; color: #666; font-size: 14px; border-top: 1px solid #e5e7eb; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🔒 マイナンバー提出依頼</h1>
            </div>
            <div class="content">
              <p>${name} 様</p>
              <div class="message-box">${message}</div>

              <p>下記のボタンからマイナンバーを安全に提出してください：</p>
              <center>
                <a href="${submitUrl}" class="button">🔒 マイナンバーを提出する</a>
              </center>

              <div class="note">
                ⚠️ このリンクは7日間有効です。期限内に提出をお願いします。
              </div>

              <div class="warning-box">
                <h3>⚠️ 取り扱い上の注意</h3>
                <ul>
                  <li>マイナンバーは特定個人情報です。取り扱いには十分ご注意ください。</li>
                  <li>このリンクは一度のみ使用可能です。</li>
                  <li>不明な点は人事部までお問い合わせください。</li>
                </ul>
              </div>
            </div>
            <div class="footer">
              <p><strong>HR System</strong></p>
              <p>このメールは自動送信されています。</p>
            </div>
          </div>
        </body>
        </html>
      `,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Send mynumber request error:', error)
    return NextResponse.json({ error: 'メール送信に失敗しました' }, { status: 500 })
  }
}