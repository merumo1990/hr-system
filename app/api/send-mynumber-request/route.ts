import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, name, message } = body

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
            .warning-box { background: #fef2f2; border-left: 4px solid #ef4444; padding: 20px; margin: 30px 0; border-radius: 8px; }
            .warning-box h3 { margin: 0 0 10px 0; color: #991b1b; font-size: 16px; }
            .warning-box ul { margin: 0; padding-left: 20px; color: #7f1d1d; font-size: 14px; }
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
              <div class="warning-box">
                <h3>⚠️ 取り扱い上の注意</h3>
                <ul>
                  <li>マイナンバーは特定個人情報です。取り扱いには十分ご注意ください。</li>
                  <li>提出方法については担当者の指示に従ってください。</li>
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