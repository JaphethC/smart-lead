# War Room | Realtor Co-Pilot

## Overview
A Next.js 14 PWA ("War Room") — a bespoke, high-tech obsidian real estate intelligence dashboard for lead agents. Styled with Tailwind CSS following a "High-Tech Obsidian" design system.

## Architecture

### Tech Stack
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS v3 with custom design tokens
- **PWA**: next-pwa (service worker, manifest)
- **APIs**: Twilio (calls), SendGrid (email)
- **Language**: TypeScript

### Project Structure
```
src/
  app/
    layout.tsx              — Root layout (fonts, PWA meta)
    page.tsx                — Main War Room dashboard
    globals.css             — Design tokens, glass-card, terminal-glow
    api/
      call/route.ts         — Twilio outbound call API
      email/route.ts        — SendGrid email API
    inventory/page.tsx      — Property inventory page
    client-logs/page.tsx    — Interaction history page
    market-pulse/page.tsx   — Market intelligence page
    call-bridge/page.tsx    — Mobile call bridge page
  components/
    layout/
      Sidebar.tsx           — Desktop left nav (lg only)
      BottomNav.tsx         — Mobile bottom nav (hidden lg)
      TopBar.tsx            — Sticky header bar
      MobileTopBar.tsx      — Mobile top bar (hidden lg)
    features/
      ActivityFeed.tsx      — Center feed with Call/Email actions
      IntelligencePanel.tsx — Right panel: Call Bridge, Memory, Transcript
      LeadList.tsx          — Left pane lead list (md+)
      LeadContext.tsx       — Right pane lead detail (md+)
      MobileFeed.tsx        — Mobile card feed + slide-up drawer
      LiveTranscriptBar.tsx — Collapsed transcript bar (mobile)
  lib/
    leads.ts                — Lead data + TypeScript types
public/
  manifest.json             — PWA manifest
  icons/icon.svg            — PWA icon
```

## Responsive Layout
- **Mobile (sm)**: MobileTopBar + MobileFeed + LiveTranscriptBar + BottomNav. No sidebar.
- **Tablet (md)**: Two-pane grid — LeadList (33%) + LeadContext (67%). Top nav. Bottom nav hidden.
- **Desktop (lg)**: Full three-pane War Room — Sidebar (fixed left) + LeadList + LeadContext + IntelligencePanel (fixed right).

## Design System
Based on `DESIGN_1774315248310.md`:
- **No-Line Rule**: Boundaries via background shifts, not borders
- **Glass Cards**: `rgba(47, 52, 68, 0.6)` + `backdrop-blur(20px)`
- **Terminal Transcripts**: `surface-container-lowest` + Space Grotesk + `text-shadow` glow on keywords
- **Gradient CTAs**: `from-primary-container (#10b981) to-primary (#4edea3)` at 135°
- **Fonts**: Manrope (headlines), Inter (body), Space Grotesk (labels/terminal)

## Backend APIs

### POST /api/call
Initiates a Twilio outbound call.
- **Body**: `{ to: string, name: string }`
- **Env vars**: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`

### POST /api/email
Sends a SendGrid email.
- **Body**: `{ to, name, subject, message }`
- **Env vars**: `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL`

## Environment Variables Required
```
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
```

## Run
```bash
npm run dev   # Development on port 5000
npm run build # Production build
npm start     # Production server on port 5000
```
