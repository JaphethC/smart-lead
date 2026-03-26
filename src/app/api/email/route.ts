import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

export async function POST(req: NextRequest) {
  const { to, name, subject, message } = await req.json()

  if (!to || !subject) {
    return NextResponse.json({ error: 'Recipient and subject are required' }, { status: 400 })
  }

  const gmailUser = process.env.GMAIL_USER || 'campfireburro@gmail.com'
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD

  if (!gmailAppPassword) {
    return NextResponse.json(
      { error: 'Gmail app password not configured. Set GMAIL_APP_PASSWORD in environment.' },
      { status: 503 }
    )
  }

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    })

    console.log(`[Email] Attempting to send from ${gmailUser} to ${to}`)

    const mailOptions = {
      from: `Smart Lead <${gmailUser}>`,
      to,
      subject,
      text: message || `Hi ${name},\n\nFollowing up on your recent inquiry.\n\nBest regards,\n[Your Name]`,
      html: `
        <div style="background:#0e1321;color:#dee2f7;font-family:Inter,sans-serif;padding:32px;border-radius:12px;max-width:600px;">
          <div style="color:#4edea3;font-weight:800;font-size:18px;margin-bottom:24px;letter-spacing:-0.5px;display:flex;align-items:center;gap:8px;">
            <span style="display:inline-block;width:28px;height:28px;background:#4edea3;border-radius:50%;text-align:center;line-height:28px;font-size:14px;">🏠</span>
            Smart Lead
          </div>
          <p style="margin:0 0 24px;color:#dee2f7;line-height:1.7;white-space:pre-line;">${(message || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
          <div style="background:#1a1f2e;border-radius:8px;padding:16px;">
            <p style="margin:0;font-size:11px;color:#86948a;font-family:monospace;text-transform:uppercase;letter-spacing:0.1em;">Sent via Smart Lead · Real Estate Intelligence Platform</p>
          </div>
        </div>
      `,
    }

    const info = await transporter.sendMail(mailOptions)
    console.log(`[Email] Successfully sent: ${info.messageId}`)

    return NextResponse.json({
      success: true,
      message: `Email sent to ${name || to}`,
      messageId: info.messageId,
    })
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error'
    console.error('[Email] Error sending via Gmail:', errorMessage, err)
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}
