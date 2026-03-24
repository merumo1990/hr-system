import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import { supabase } from '@/lib/supabase'

async function getEmailSettings() {
  try {
    const { data } = await supabase
      .from('email_settings')
      .select('*')
      .eq('id', 1)
      .single()
    if (data) return data
  } catch {}
  return {
    from_name: 'IGNIS HR System',
    from_email: 'noreply@ignis-hr.co.jp',
    invite_subject: '【IGNIS HR】従業員招待のご案内',
    invite_body: '下記リンクより従業員情報を入力してください。\n\n{invite_url}\n\nご不明な点はご連絡ください。',
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, department, position, employment_type, location, invitationUrl, invited_by } = body

    const settings = await getEmailSettings()

    const bodyText = settings.invite_body
      .replace(/\\n/g, '\n')
      .replace('{invite_url}', invitationUrl)

    const bodyHtml = bodyText
      .split('\n')
      .map((line: string) => {
        const urlRegex = /(https?:\/\/[^\s]+)/g
        return line.replace(urlRegex, (url: string) =>
          `<a href="${url}" style="display:inline-block;background:linear-gradient(135deg,#10b981 0%,#059669 100%);color:white;padding:14px 36px;text-decoration:none;border-radius:10px;font-weight:bold;font-size:16px;margin:16px 0;box-shadow:0 4px 15px rgba(16,185,129,0.4);">✅ 登録を完了する</a>`
        )
      })
      .join('<br>')

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'cwuysk@gmail.com',
        pass: 'uaszcizevvcntihq',
      },
    })

    await transporter.sendMail({
      from: `"${settings.from_name}" <cwuysk@gmail.com>`,
      to: email,
      subject: settings.invite_subject,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; line-height: 1.8; color: #333; background-color: #f5f7fa; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 40px auto; background: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 36px 30px; text-align: center; }
            .header h1 { margin: 0; font-size: 26px; font-weight: 900; letter-spacing: 0.05em; }
            .header p { margin: 8px 0 0; font-size: 14px; opacity: 0.75; letter-spacing: 0.2em; }
            .content { padding: 36px 30px; font-size: 16px; }
            .info-box { background: #f9fafb; border-left: 4px solid #667eea; padding: 20px; margin: 24px 0; border-radius: 8px; }
            .info-box h3 { margin: 0 0 12px; color: #667eea; font-size: 16px; }
            .info-item { display: flex; margin-bottom: 10px; font-size: 15px; }
            .info-label { font-weight: 600; color: #666; min-width: 110px; }
            .body-text { white-space: pre-wrap; font-size: 15px; line-height: 1.9; color: #444; margin: 24px 0; }
            .note { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 14px 16px; margin: 20px 0; border-radius: 8px; font-size: 14px; color: #92400e; }
            .footer { background: #f9fafb; padding: 24px 30px; text-align: center; color: #888; font-size: 13px; border-top: 1px solid #e5e7eb; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>IGNIS HR SYSTEM</h1>
              <p>${settings.invite_subject}</p>
            </div>
            <div class="content">
              <div class="info-box">
                <h3>📋 登録予定情報</h3>
                <div class="info-item"><span class="info-label">🏢 部署:</span><span>${department || '未設定'}</span></div>
                <div class="info-item"><span class="info-label">👤 役職:</span><span>${position || ''}</span></div>
                <div class="info-item"><span class="info-label">💼 雇用形態:</span><span>${employment_type || ''}</span></div>
                ${location ? `<div class="info-item"><span class="info-label">📍 勤務地:</span><span>${location}</span></div>` : ''}
              </div>
              <div class="body-text">${bodyHtml}</div>
              <div class="note">⚠️ このリンクは7日間有効です。期限内に登録を完了してください。</div>
            </div>
            <div class="footer">
              <strong>${settings.from_name}</strong><br>
              このメールは自動送信されています。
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
