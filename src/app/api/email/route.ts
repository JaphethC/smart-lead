import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const { to, name, subject, message } = await req.json()

  if (!to || !subject) {
    return NextResponse.json({ error: 'Recipient and subject are required' }, { status: 400 })
  }

  const apiKey = process.env.SENDGRID_API_KEY
  const fromEmail = process.env.SENDGRID_FROM_EMAIL || 'noreply@warroom.app'

  if (!apiKey) {
    return NextResponse.json(
      { error: 'SendGrid API key not configured. Set SENDGRID_API_KEY in environment.' },
      { status: 503 }
    )
  }

  try {
    const sgMail = require('@sendgrid/mail')
    sgMail.setApiKey(apiKey)

    const msg = {
      to,
      from: fromEmail,
      subject,
      text: message || `Hi ${name},\n\nFollowing up on your recent inquiry.\n\nBest regards,\nLead Agent`,
      html: `
        <div style="background:#0e1321;color:#dee2f7;font-family:Inter,sans-serif;padding:32px;border-radius:12px;max-width:600px;">
          <div style="color:#4edea3;font-weight:800;font-size:20px;margin-bottom:24px;letter-spacing:-0.5px;">WAR ROOM</div>
          <p style="margin:0 0 16px;">Hi <strong>${name || to}</strong>,</p>
          <p style="margin:0 0 24px;color:#bbcabf;line-height:1.6;">${(message || '').replace(/\n/g, '<br/>')}</p>
          <div style="background:#1a1f2e;border-radius:8px;padding:16px;">
            <p style="margin:0;font-size:12px;color:#86948a;font-family:'Space Grotesk',monospace;text-transform:uppercase;letter-spacing:0.1em;">Sent via War Room Intelligence Platform</p>
          </div>
        </div>
      `,
    }

    await sgMail.send(msg)

    return NextResponse.json({
      success: true,
      message: `Email sent to ${name || to}`,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
