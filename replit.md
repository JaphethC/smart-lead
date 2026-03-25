# War Room | Realtor Co-Pilot

## Overview
A Next.js 14 PWA ("War Room") — a bespoke real estate intelligence dashboard for lead agents in Springfield, MO. Powered by a "Cognitive Core" using Gemini AI that extracts structured intelligence from inbound emails (IMAP listener + SendGrid webhooks) and live call transcripts (Twilio Conference), displaying everything in real time via SSE.

## Architecture

### Tech Stack
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS v3 with custom design tokens
- **PWA**: next-pwa (service worker, manifest)
- **Database**: PostgreSQL (Replit-managed), via `pg` pool
- **AI**: Google Gemini (`gemini-2.5-flash`) — email + transcript intelligence
- **Calls**: Twilio Conference bridge with recording + transcription callback
- **Email (outbound)**: SendGrid
- **Email (inbound)**: IMAP via `imapflow` + `mailparser`
- **Language**: TypeScript

### Project Structure
```
src/
  app/
    layout.tsx                    — Root layout (fonts, PWA meta)
    page.tsx                      — Main War Room dashboard
    globals.css                   — Design tokens, glass-card, terminal-glow
    api/
      call/route.ts               — Twilio Conference call bridge (dynamic agentPhone)
      email/route.ts              — SendGrid outbound email API
      settings/route.ts           — Agent phone GET/PUT (stored in settings DB table)
      leads/
        route.ts                  — GET all leads
        [id]/route.ts             — GET single lead
        [id]/memory/route.ts      — GET/PATCH lead context_memory JSONB
        [id]/stream/route.ts      — SSE stream: pushes memory_update every 3s
      webhooks/
        email/route.ts            — SendGrid inbound email → Gemini extraction
        call-transcript/route.ts  — Twilio transcription callback → Gemini extraction
        call-status/route.ts      — Twilio call-status callback (logging)
      demo/
        inject/route.ts           — Demo: simulate email/call text → Gemini → DB
    inventory/page.tsx            — Property inventory page
    client-logs/page.tsx          — Interaction history page
    market-pulse/page.tsx         — Market intelligence page
    call-bridge/page.tsx          — Mobile call bridge page
  components/
    layout/
      Sidebar.tsx                 — Desktop left nav (lg only)
      BottomNav.tsx               — Mobile bottom nav (hidden lg)
      TopBar.tsx                  — Sticky header with Settings gear icon
      MobileTopBar.tsx            — Mobile top bar
    features/
      ActivityFeed.tsx            — Center feed
      IntelligencePanel.tsx       — Right panel: AI memory display
      LeadList.tsx                — Left pane lead list
      LeadContext.tsx             — Center pane: Overview + Actions tabs
      SettingsDialog.tsx          — Agent phone settings modal (judges enter their number)
      MobileFeed.tsx              — Mobile card feed + slide-up drawer
      LiveTranscriptBar.tsx       — Collapsed transcript bar (mobile)
  lib/
    leads.ts                      — Lead TypeScript types + static seed data
    db.ts                         — PostgreSQL pool helpers (query, queryOne)
    gemini.ts                     — Gemini client, system prompt, extractMemoryFrom*()
    personaEngine.ts              — Email classifier + real estate intel extractor (IMAP)
    useLeadMemory.ts              — SSE hook: streams context_memory updates live
  services/
    emailService.ts               — IMAP listener: polls inbox every 5 min, processes leads
  instrumentation.ts              — Next.js server hook: starts emailService on boot
public/
  manifest.json                   — PWA manifest
  icons/icon.svg                  — PWA icon
```

## Responsive Layout
- **Mobile (sm)**: MobileTopBar + MobileFeed + LiveTranscriptBar + BottomNav. No sidebar.
- **Tablet (md)**: Two-pane grid — LeadList (33%) + LeadContext (67%). Top nav. Bottom nav hidden.
- **Desktop (lg)**: Full three-pane War Room — Sidebar (fixed left) + LeadList + LeadContext + IntelligencePanel (fixed right).

## Design System
- **Background**: `#0e1321` (deep obsidian)
- **Primary accent**: `#4edea3` (mint/teal)
- **Glass Cards**: `rgba(47, 52, 68, 0.6)` + `backdrop-blur(20px)`
- **Terminal Transcripts**: `surface-container-lowest` + Space Grotesk + glow on keywords
- **Gradient CTAs**: `linear-gradient(135deg, #10b981, #4edea3)`
- **Fonts**: Manrope (headlines), Inter (body), Space Grotesk (labels/terminal) — loaded via globals.css @import only

## Cognitive Core — context_memory JSONB Schema
```json
{
  "facts": [],
  "budget": null,
  "neighborhoods": [],
  "specific_needs": [],
  "suggested_tips": [],
  "transcript_highlights": [],
  "sentiment_label": "High Intent | Just Browsing | Frustrated | null",
  "strategy_tip": null,
  "property_interest": null,
  "intent": "buying | selling | renting | investing | null",
  "urgency": null,
  "financing_status": "pre-approved | seeking-financing | cash | null"
}
```

## Email Intelligence Flow
1. IMAP listener (`emailService.ts`) polls every 5 minutes for UNSEEN messages
2. Each email is sent to `personaEngine.ts` → Gemini classifies as `new_lead` or `ongoing_conversation`
3. Real estate intel extracted: property interest, intent, budget, urgency, financing status
4. If email matches an existing lead → `context_memory` merged; if new → lead created in DB
5. Email marked as `\Seen` to prevent double-processing
6. SSE stream pushes updated memory to all connected War Room clients in real time

## API Reference

### POST /api/call
Twilio Conference bridge. Dials agent first, then lead.
- **Body**: `{ to, name, leadId, agentPhone? }`
- **Falls back**: agentPhone → settings DB table → AGENT_PHONE_NUMBER env var

### POST /api/demo/inject
Demo endpoint for judges. Simulates email/call text through Gemini without real Twilio/SendGrid.
- **Body**: `{ leadId, type: "email"|"call", content }`

### GET /api/leads/[id]/stream
Server-Sent Events. Pushes `memory_update` events every 3 seconds when DB changes.

## Environment Variables Required
```
# AI
GEMINI_API_KEY=

# IMAP (inbound email listener)
IMAP_HOST=imap.gmail.com
IMAP_USER=agent@yourdomain.com
IMAP_PASS=your-app-password
IMAP_PORT=993          # optional, default 993
IMAP_TLS=true          # optional, default true

# Twilio (call bridge)
TWILIO_ACCOUNT_SID=ACxxxx
TWILIO_AUTH_TOKEN=xxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
AGENT_PHONE_NUMBER=+1xxxxxxxxxx   # fallback if not set via Settings UI

# SendGrid (outbound email)
SENDGRID_API_KEY=SG.xxxx
SENDGRID_FROM_EMAIL=noreply@yourdomain.com
```

## Run
```bash
npm run dev   # Development on port 5000
npm run build # Production build
npm start     # Production server on port 5000
```
