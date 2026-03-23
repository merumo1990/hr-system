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
    const { approvedBy } = await req.json().catch(() => ({}))

    const token = req.headers.get('authorization')?.replace('Bearer ', '')
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    })

    // 申請取得
    const { data: wf, error: wfErr } = await supabase
      .from('workflow_requests')
      .select('*')
      .eq('id', id)
      .single()
    if (wfErr || !wf) return NextResponse.json({ error: '申請が見つかりません' }, { status: 404 })
    if (wf.status !== '申請中' && wf.status !== '再申請中') return NextResponse.json({ error: '申請中または再申請中の申請のみ承認できます' }, { status: 400 })

    const now = new Date().toISOString()
    const rd = (wf.request_data || {}) as Record<string, string>
    const empId = wf.employee_id

    // タイプ別に従業員情報を反映（ステータス更新より先に行う）
    if (wf.type === '住所変更') {
      const rows = [
        { field_name: 'current_postal_code', field_value: rd.current_postal_code },
        { field_name: 'current_prefecture',  field_value: rd.current_prefecture  },
        { field_name: 'current_city',        field_value: rd.current_city        },
        { field_name: 'current_street',      field_value: rd.current_street      },
        { field_name: 'current_building',    field_value: rd.current_building    },
        { field_name: 'jumin_postal_code',   field_value: rd.jumin_postal_code   },
        { field_name: 'jumin_prefecture',    field_value: rd.jumin_prefecture    },
        { field_name: 'jumin_city',          field_value: rd.jumin_city          },
        { field_name: 'jumin_street',        field_value: rd.jumin_street        },
        { field_name: 'jumin_building',      field_value: rd.jumin_building      },
        { field_name: 'address_changed_date',        field_value: rd.changed_date                },
        { field_name: 'current_address_yomigana',    field_value: rd.cur_address_yomigana        },
        { field_name: 'household_head_name',         field_value: rd.household_head_name         },
        { field_name: 'household_head_relationship', field_value: rd.household_head_relationship },
        { field_name: 'commute_route',               field_value: rd.commute_route               },
        { field_name: 'commute1_fee',                field_value: rd.commute1_fee                },
        { field_name: 'commute1_period',             field_value: rd.commute1_period             },
        { field_name: 'commute1_oneway',             field_value: rd.commute1_oneway             },
        { field_name: 'commute2_fee',                field_value: rd.commute2_fee                },
        { field_name: 'commute2_period',             field_value: rd.commute2_period             },
        { field_name: 'commute2_oneway',             field_value: rd.commute2_oneway             },
        { field_name: 'emergency_last_name',         field_value: rd.emergency_last_name         },
        { field_name: 'emergency_first_name',        field_value: rd.emergency_first_name        },
        { field_name: 'emergency_phone',             field_value: rd.emergency_phone             },
        { field_name: 'emergency_relationship',      field_value: rd.emergency_relationship      },
        { field_name: 'emergency_postal_code',       field_value: rd.emergency_postal_code       },
        { field_name: 'emergency_prefecture',        field_value: rd.emergency_prefecture        },
        { field_name: 'emergency_city',              field_value: rd.emergency_city              },
        { field_name: 'emergency_street',            field_value: rd.emergency_street            },
        { field_name: 'emergency_building',          field_value: rd.emergency_building          },
      ]
        .filter(r => r.field_value)
        .map(r => ({ employee_id: empId, field_name: r.field_name, field_value: r.field_value! }))
      if (rows.length > 0) await supabase.from('employee_custom_data').upsert(rows, { onConflict: 'employee_id,field_name' })

    } else if (wf.type === '通勤経路変更') {
      const rows = [
        { field_name: 'commute_route',   field_value: rd.commute_route   },
        { field_name: 'commute1_fee',    field_value: rd.commute1_fee    },
        { field_name: 'commute1_period', field_value: rd.commute1_period },
        { field_name: 'commute1_oneway', field_value: rd.commute1_oneway },
        { field_name: 'commute2_fee',    field_value: rd.commute2_fee    },
        { field_name: 'commute2_period', field_value: rd.commute2_period },
        { field_name: 'commute2_oneway', field_value: rd.commute2_oneway },
      ]
        .filter(r => r.field_value)
        .map(r => ({ employee_id: empId, field_name: r.field_name, field_value: r.field_value! }))
      if (rows.length > 0) await supabase.from('employee_custom_data').upsert(rows, { onConflict: 'employee_id,field_name' })

    } else if (wf.type === '氏名変更') {
      const empUpdate: Record<string, string> = {}
      if (rd.new_last_name)  empUpdate.last_name  = rd.new_last_name
      if (rd.new_first_name) empUpdate.first_name = rd.new_first_name
      if (Object.keys(empUpdate).length > 0) {
        await supabase.from('employees').update(empUpdate).eq('id', empId)
      }
      const customRows: { employee_id: number; field_name: string; field_value: string }[] = []
      if (rd.new_last_name_kana)  customRows.push({ employee_id: empId, field_name: 'last_name_kana',  field_value: rd.new_last_name_kana })
      if (rd.new_first_name_kana) customRows.push({ employee_id: empId, field_name: 'first_name_kana', field_value: rd.new_first_name_kana })
      if (rd.name_change_reason)  customRows.push({ employee_id: empId, field_name: 'name_change_reason', field_value: rd.name_change_reason })
      if (rd.business_name_enabled === '使用する') {
        if (rd.business_last_name)       customRows.push({ employee_id: empId, field_name: 'business_last_name',       field_value: rd.business_last_name })
        if (rd.business_first_name)      customRows.push({ employee_id: empId, field_name: 'business_first_name',      field_value: rd.business_first_name })
        if (rd.business_last_name_kana)  customRows.push({ employee_id: empId, field_name: 'business_last_name_kana',  field_value: rd.business_last_name_kana })
        if (rd.business_first_name_kana) customRows.push({ employee_id: empId, field_name: 'business_first_name_kana', field_value: rd.business_first_name_kana })
      } else if (rd.business_name_enabled === '使用しない') {
        customRows.push({ employee_id: empId, field_name: 'business_last_name',       field_value: '' })
        customRows.push({ employee_id: empId, field_name: 'business_first_name',      field_value: '' })
        customRows.push({ employee_id: empId, field_name: 'business_last_name_kana',  field_value: '' })
        customRows.push({ employee_id: empId, field_name: 'business_first_name_kana', field_value: '' })
      }
      if (customRows.length > 0) await supabase.from('employee_custom_data').upsert(customRows, { onConflict: 'employee_id,field_name' })

    } else if (wf.type === '扶養追加') {
      const incomeRaw = rd.annual_estimated_income ? rd.annual_estimated_income.replace(/,/g, '') : ''
      if (rd.existing_family_member_id) {
        // 既存メンバーの扶養ステータスを更新
        const updatePayload: Record<string, string | number | null> = {}
        if (rd.social_insurance_status) updatePayload.social_insurance_status = rd.social_insurance_status
        if (rd.social_insurance_start_date) updatePayload.social_insurance_start_date = rd.social_insurance_start_date
        if (rd.social_insurance_reason) updatePayload.social_insurance_reason = rd.social_insurance_reason
        if (rd.tax_status) updatePayload.tax_status = rd.tax_status
        if (rd.tax_start_date) updatePayload.tax_start_date = rd.tax_start_date
        if (rd.tax_reason) updatePayload.tax_reason = rd.tax_reason
        if (incomeRaw) updatePayload.annual_estimated_income = parseInt(incomeRaw, 10)
        const { error: famErr } = await supabase.from('family_members').update(updatePayload).eq('id', rd.existing_family_member_id)
        if (famErr) console.error('[扶養追加 update error]', famErr.message)
      } else {
        // 新規メンバーを追加
        const { error: famErr } = await supabase.from('family_members').insert({
          employee_id:                    empId,
          relationship:                   rd.relationship                   || '',
          last_name:                      rd.last_name                      || '',
          first_name:                     rd.first_name                     || '',
          last_name_kana:                 rd.last_name_kana                 || '',
          first_name_kana:                rd.first_name_kana                || '',
          birth_date:                     rd.birth_date                     || null,
          gender:                         rd.gender                         || '',
          phone:                          rd.phone                          || '',
          occupation:                     rd.occupation                     || '',
          residence:                      rd.residence                      || '同居',
          social_insurance_status:        rd.social_insurance_status        || '不明',
          social_insurance_start_date:    rd.social_insurance_start_date    || null,
          social_insurance_reason:        rd.social_insurance_reason        || '',
          tax_status:                     rd.tax_status                     || '扶養しない',
          tax_start_date:                 rd.tax_start_date                 || null,
          tax_reason:                     rd.tax_reason                     || '',
          annual_estimated_income:        incomeRaw ? parseInt(incomeRaw, 10) : null,
          my_number_status:               '未提出',
        })
        if (famErr) console.error('[扶養追加 insert error]', famErr.message)
      }

    } else if (wf.type === '扶養削除' && rd.family_member_id) {
      // 社会保険・税扶養を「扶養しない」に切り替え、外れた日・削除理由を記録（レコードは残す）
      const endUpdate: Record<string, string | null> = {
        social_insurance_status: '扶養しない',
        tax_status: '扶養しない',
      }
      if (rd.social_insurance_end_date) endUpdate.social_insurance_end_date = rd.social_insurance_end_date
      if (rd.social_insurance_deletion_reason) endUpdate.social_insurance_deletion_reason = rd.social_insurance_deletion_reason
      if (rd.tax_end_date) endUpdate.tax_end_date = rd.tax_end_date
      if (rd.tax_deletion_reason) endUpdate.deletion_reason = rd.tax_deletion_reason
      await supabase.from('family_members').update(endUpdate).eq('id', rd.family_member_id)
    }

    // データ処理完了後にステータスを承認済みに更新
    await supabase.from('workflow_requests').update({
      status: '承認済み',
      approved_at: now,
      approved_by: approvedBy || '管理者',
      updated_at: now,
    }).eq('id', id)

    // 変更ログ（失敗しても承認処理は成功扱い）
    try {
      await supabase.from('employee_change_logs').insert({
        employee_id:      empId,
        changed_by_name:  approvedBy || '管理者',
        field_name:       'workflow_type',
        field_label:      'ワークフロー',
        before_value:     '申請中',
        after_value:      `${wf.type}（承認済み）`,
        change_type:      'workflow_approve',
      })
    } catch { /* 変更ログ失敗は無視 */ }

    // メール通知（失敗しても承認処理は成功扱い）
    let emp: { email?: string; last_name?: string; first_name?: string; name?: string } | null = null
    try {
      const { data } = await supabase.from('employees').select('email, last_name, first_name, name').eq('id', empId).single()
      emp = data
    } catch { emp = null }
    const empName = emp?.last_name ? `${emp.last_name} ${emp.first_name ?? ''}` : (emp?.name ?? wf.employee_name ?? '従業員')
    if (emp?.email) {
      transporter.sendMail({
        from: '"IGNIS HR" <cwuysk@gmail.com>',
        to: emp.email,
        subject: `【IGNIS HR】${wf.type}申請が承認されました`,
        html: `
          <!DOCTYPE html><html><head><meta charset="utf-8">
          <style>body{font-family:'Helvetica Neue',Arial,sans-serif;line-height:1.8;color:#333;background:#f5f7fa;margin:0;padding:0;}
          .container{max-width:600px;margin:40px auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1);}
          .header{background:linear-gradient(135deg,#10b981 0%,#059669 100%);color:white;padding:40px 30px;text-align:center;}
          .header h1{margin:0;font-size:24px;font-weight:900;}
          .content{padding:40px 30px;}
          .content p{margin:0 0 16px 0;font-size:15px;}
          .box{background:#f0fdf4;border-left:4px solid #10b981;padding:20px;margin:24px 0;border-radius:8px;}
          .box .label{font-size:12px;color:#10b981;font-weight:700;text-transform:uppercase;margin-bottom:6px;}
          .box .title{font-size:18px;font-weight:800;color:#333;}
          .footer{background:#f9fafb;padding:24px 30px;text-align:center;color:#999;font-size:13px;border-top:1px solid #e5e7eb;}
          </style></head><body>
          <div class="container">
            <div class="header"><h1>✅ 申請が承認されました</h1></div>
            <div class="content">
              <p>${empName} さん</p>
              <p>以下の申請が承認されました。従業員情報に反映済みです。</p>
              <div class="box">
                <div class="label">申請タイプ</div>
                <div class="title">📋 ${wf.type}</div>
              </div>
              <p>承認日時：${new Date(now).toLocaleString('ja-JP')}</p>
              <p>承認者：${approvedBy || '管理者'}</p>
            </div>
            <div class="footer"><strong>IGNIS HR</strong></div>
          </div>
          </body></html>
        `,
      }).catch((e: unknown) => { console.error('[approve mail error]', e) })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[workflow approve]', err)
    return NextResponse.json({ error: '承認処理に失敗しました' }, { status: 500 })
  }
}
