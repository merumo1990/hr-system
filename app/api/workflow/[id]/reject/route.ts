import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import nodemailer from 'nodemailer'

const SUPABASE_URL = 'https://hkqdymdvkfxhchvkslyo.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhrcWR5bWR2a2Z4aGNodmtzbHlvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyNjE0NTksImV4cCI6MjA4NjgzNzQ1OX0.x4aWsD4f-p1pk_dSeqFt8FK427fshnWsI3S48va7lY0'

const transporter = nodemailer.createTransport({
  host: 'smtp.gmail.com',
  port: 465,
  secure: true,
  auth: { user: 'cwuysk@gmail.com', pass: 'uaszcizevvcntihq' },
})

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { rejectedBy, reason } = await req.json().catch(() => ({}))

    const token = req.headers.get('authorization')?.replace('Bearer ', '')
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    })

    const { data: wf, error: wfErr } = await supabase
      .from('workflow_requests')
      .select('*')
      .eq('id', id)
      .single()
    if (wfErr || !wf) return NextResponse.json({ error: '申請が見つかりません' }, { status: 404 })

    const now = new Date().toISOString()

    await supabase.from('workflow_requests').update({
      status: '差し戻し',
      rejection_reason: reason || '',
      updated_at: now,
    }).eq('id', id)

    // メール通知
    const empId = wf.employee_id
    const { data: emp } = await supabase.from('employees').select('email, last_name, first_name, name').eq('id', empId).single()
    const empName = emp?.last_name ? `${emp.last_name} ${emp.first_name ?? ''}` : (emp?.name ?? wf.employee_name ?? '従業員')
    if (emp?.email) {
      await transporter.sendMail({
        from: '"IGNIS HR" <cwuysk@gmail.com>',
        to: emp.email,
        subject: `【IGNIS HR】${wf.type}申請が差し戻されました`,
        html: `
          <!DOCTYPE html><html><head><meta charset="utf-8">
          <style>body{font-family:'Helvetica Neue',Arial,sans-serif;line-height:1.8;color:#333;background:#f5f7fa;margin:0;padding:0;}
          .container{max-width:600px;margin:40px auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1);}
          .header{background:linear-gradient(135deg,#f59e0b 0%,#d97706 100%);color:white;padding:40px 30px;text-align:center;}
          .header h1{margin:0;font-size:24px;font-weight:900;}
          .content{padding:40px 30px;}
          .content p{margin:0 0 16px 0;font-size:15px;}
          .box{background:#fffbeb;border-left:4px solid #f59e0b;padding:20px;margin:24px 0;border-radius:8px;}
          .box .label{font-size:12px;color:#f59e0b;font-weight:700;text-transform:uppercase;margin-bottom:6px;}
          .box .title{font-size:16px;font-weight:700;color:#333;}
          .reason-box{background:#fef2f2;border-left:4px solid #ef4444;padding:20px;margin:24px 0;border-radius:8px;}
          .footer{background:#f9fafb;padding:24px 30px;text-align:center;color:#999;font-size:13px;border-top:1px solid #e5e7eb;}
          </style></head><body>
          <div class="container">
            <div class="header"><h1>🔄 申請が差し戻されました</h1></div>
            <div class="content">
              <p>${empName} さん</p>
              <p>以下の申請が差し戻されました。内容を修正して再申請してください。</p>
              <div class="box">
                <div class="label">申請タイプ</div>
                <div class="title">📋 ${wf.type}</div>
              </div>
              ${reason ? `
              <div class="reason-box">
                <div style="font-size:13px;color:#ef4444;font-weight:700;margin-bottom:8px;">差し戻し理由</div>
                <div style="font-size:15px;color:#333;">${reason}</div>
              </div>` : ''}
              <p>差し戻し日時：${new Date(now).toLocaleString('ja-JP')}</p>
            </div>
            <div class="footer"><strong>IGNIS HR</strong></div>
          </div>
          </body></html>
        `,
      }).catch(() => {})
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[workflow reject]', err)
    return NextResponse.json({ error: '差し戻し処理に失敗しました' }, { status: 500 })
  }
}
