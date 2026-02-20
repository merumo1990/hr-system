import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, department, position, employment_type, location, invitationUrl, invited_by } = body

// Nodemailerトランスポーターを作成
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: 'cwuysk@gmail.com',
    pass: 'uaszcizevvcntihq',  // スペースなし
  },
})

// メールを送信
await transporter.sendMail({
  from: '"HR System" <cwuysk@gmail.com>',
  to: email,
  subject: '【HR System】従業員招待のご案内',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body {
              font-family: 'Segoe UI', Arial, sans-serif;
              line-height: 1.8;
              color: #333;
              background-color: #f5f7fa;
              margin: 0;
              padding: 0;
            }
            .container {
              max-width: 600px;
              margin: 40px auto;
              background: white;
              border-radius: 16px;
              overflow: hidden;
              box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
            }
            .header {
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              padding: 40px 30px;
              text-align: center;
            }
            .header h1 {
              margin: 0;
              font-size: 28px;
              font-weight: 900;
            }
            .content {
              padding: 40px 30px;
            }
            .content p {
              margin: 0 0 20px 0;
              font-size: 16px;
            }
            .info-box {
              background: #f9fafb;
              border-left: 4px solid #667eea;
              padding: 20px;
              margin: 30px 0;
              border-radius: 8px;
            }
            .info-box h3 {
              margin: 0 0 15px 0;
              color: #667eea;
              font-size: 18px;
            }
            .info-item {
              display: flex;
              margin-bottom: 12px;
              font-size: 15px;
            }
            .info-label {
              font-weight: 600;
              color: #666;
              min-width: 120px;
            }
            .info-value {
              color: #333;
            }
            .button {
              display: inline-block;
              background: linear-gradient(135deg, #10b981 0%, #059669 100%);
              color: white;
              padding: 16px 40px;
              text-decoration: none;
              border-radius: 12px;
              font-weight: bold;
              font-size: 16px;
              margin: 30px 0;
              box-shadow: 0 4px 15px rgba(16, 185, 129, 0.4);
            }
            .note {
              background: #fef3c7;
              border-left: 4px solid #f59e0b;
              padding: 15px;
              margin: 20px 0;
              border-radius: 8px;
              font-size: 14px;
              color: #92400e;
            }
            .footer {
              background: #f9fafb;
              padding: 30px;
              text-align: center;
              color: #666;
              font-size: 14px;
              border-top: 1px solid #e5e7eb;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🎉 従業員招待のご案内</h1>
            </div>
            <div class="content">
              <p>こんにちは、</p>
              <p>${invited_by || '管理者'}より、HR Systemへの招待が届いています。</p>
              
              <div class="info-box">
                <h3>📋 登録予定情報</h3>
                <div class="info-item">
                  <span class="info-label">🏢 部署:</span>
                  <span class="info-value">${department || '未設定'}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">👤 役職:</span>
                  <span class="info-value">${position}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">💼 雇用形態:</span>
                  <span class="info-value">${employment_type}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">📍 勤務地:</span>
                  <span class="info-value">${location}</span>
                </div>
              </div>

              <p>下記のボタンをクリックして、従業員登録を完了してください:</p>
              
              <center>
                <a href="${invitationUrl}" class="button">
                  ✅ 登録を完了する
                </a>
              </center>

              <div class="note">
                ⚠️ このリンクは7日間有効です。期限内に登録を完了してください。
              </div>

              <p>ご不明な点がございましたら、人事部までお問い合わせください。</p>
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
    console.error('Send invitation error:', error)
    return NextResponse.json({ error: 'メール送信に失敗しました' }, { status: 500 })
  }
}