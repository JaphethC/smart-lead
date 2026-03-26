# War Room | Realtor Co-Pilot

## Overview
A Next.js 14 PWA ("War Room") — a bespoke real estate intelligence dashboard for lead agents in Springfield, MO. Powered by a "Cognitive Core" using OpenRouter AI (google/gemini-2.5-flash) that extracts structured intelligence from inbound emails (IMAP listener) and live call transcripts (Twilio voice bridge), displaying everything in real time via SSE.

## Key Features
- **Local Intelligence Engine** (`src/lib/localIntelEngine.ts`): After each email is processed, Gemini automatically runs two analyses:
  1. **Stale Fact Detection** — Scans lead facts for time-sensitive language (auction deadlines, countdown language, date references) and flags them with orange strikethrough warnings in the UI
  2. **Springfield Local Intel** — Detects interest signals (dogs/pets → dog parks, kids → school districts, employer mentions → commute times) and generates hyper-local Springfield, MO intelligence cards shown in the Overview
- Triggered automatically (fire-and-forget) after each email processed; can also be manually forced via the "Refresh Intel" button in the AI Intelligence section header
- Results stored in `context_memory.stale_facts`, `context_memory.local_intel`, `context_memory.intel_enriched_at`
- API route: `POST /api/leads/[id]/enrich` (with `force: true` to bypass 12-hour cache)

## Architecture

### Tech Stack
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS v3 with custom design tokens
- **PWA**: next-pwa (service worker, manifest)
- **Database**: PostgreSQL (Replit-managed), via `pg` pool
- **AI**: OpenRouter (`google/gemini-2.5-flash`) — email + transcript + note intelligence
- **Calls**: Twilio voice bridge (agent-first) with dual-channel recording + transcription callback
- **Email (outbound)**: Gmail SMTP via nodemailer (`GMAIL_USER` + `GMAIL_APP_PASSWORD`)
- **Email (inbound)**: IMAP via `imapflow` + `mailparser`
- **Language**: TypeScript

### Voice Bridge Flow — Outbound (Agent initiates)
1. App calls agent phone first with a webhook URL pointing to `/api/voice/bridge-lead`
2. Agent answers → Twilio hits bridge webhook → returns `<Dial>` TwiML connecting agent to lead
3. Conversation recorded (mono, both sides)
4. On completion: recording callback hits `/api/voice/transcription-callback`
5. AI (`analyzeCallTranscript`) extracts intelligence + implicit signals → updates `context_memory`
6. SSE stream pushes `memory_update` event to desktop UI within 3 seconds

### Voice Bridge Flow — Inbound (Lead calls Twilio number)
1. Lead calls the Twilio number → Twilio POSTs to `/api/voice/inbound`
2. Inbound handler: extracts caller phone → DB lookup by last 10 digits → resolves agent phone from settings
3. Calls agent via REST API with webhook URL pointing to `/api/voice/agent-join`
4. Puts lead in conference room (hold music) with `record="record-from-start"`
5. Agent answers → `/api/voice/agent-join` announces caller, joins same conference room
6. Both parties in call → conference recording fires same transcription pipeline when complete
7. Lead's `last_contacted_at` + `contact_count` updated on inbound call receipt

**Twilio console setup required**: Set the Voice webhook for your Twilio phone number to `[app-url]/api/voice/inbound`

### Project Structure
```
src/
  app/
    layout.tsx                    — Root layout (fonts, PWA meta)
    page.tsx                      — Main War Room dashboard
    globals.css                   — Design tokens, glass-card, terminal-glow
    api/
      call/route.ts               — POST: initiates call via voiceService.initiateCallBridge()
      email/route.ts              — Gmail SMTP outbound email (nodemailer)
      settings/route.ts           — Agent phone GET/PUT (settings DB table)
      leads/
        route.ts                  — GET all leads
        [id]/route.ts             — GET single lead
        [id]/memory/route.ts      — GET/PATCH lead context_memory JSONB
        [id]/stream/route.ts      — SSE stream: pushes memory_update every 3s
        [id]/contact/route.ts     — POST: log contact attempt
      voice/
        bridge-lead/route.ts      — TwiML webhook: <Dial> TwiML (agent → lead bridge, outbound)
        inbound/route.ts          — TwiML webhook: handles inbound calls from leads to Twilio number
        agent-join/route.ts       — TwiML webhook: agent answers inbound bridge; announces caller, joins conference
        transcription-callback/   — Twilio transcript + recording callbacks → AI enrichment
      webhooks/
        call-transcript/route.ts  — Legacy Twilio transcription callback (uses analyzeCallTranscript)
        call-status/route.ts      — Twilio call-status callback (logging)
      demo/
        inject/route.ts           — Demo: simulate email/call text → AI → DB
    inventory/page.tsx            — Property inventory page
    client-logs/page.tsx          — Interaction history page
    market-pulse/page.tsx         — Market intelligence page
    call-bridge/page.tsx          — Mobile call bridge page (live leads from API)
  services/
    voiceService.ts               — Call bridge abstraction: initiateCallBridge, resolveAgentPhone, getTwilioClient
  components/
    layout/
      Sidebar.tsx                 — Desktop left nav (lg only)
      BottomNav.tsx               — Mobile bottom nav (hidden lg)
      TopBar.tsx                  — Sticky header with Settings gear icon
      MobileTopBar.tsx            — Mobile top bar
      SettingsModal.tsx           — Modal: agent phone, email prefs
    features/
      LeadContext.tsx             — Desktop: full lead detail, memory, notes, email, call
      LeadList.tsx                — Desktop lead list with filters
      MobileLeadCard.tsx          — Mobile lead card
      SpeedToLeadPulse.tsx        — Speed-to-Lead alert widget
      CommissionRisk.tsx          — Commission at risk widget
      FollowUpEngine.tsx          — 3-3-3 follow-up task engine
      MemoryNuggets.tsx           — Key lead memory display
  lib/
    db.ts                         — PostgreSQL pool + helpers (query, queryOne)
    personaEngine.ts              — AI extraction: extractPersonaFromEmail, analyzeAgentNote,
                                    analyzeCallTranscript (implicit signal detection)
    gemini.ts                     — OpenRouter wrapper + email helpers
  services/
    emailService.ts               — IMAP listener (imapflow) — polls every 5 min
```

### Database Schema
```sql
leads:
  id varchar PK, name, phone, email, status ('HOT'|'WARM'|'COLD'|'DEAD'),
  lead_type, source, budget, notes, contact_count, last_contacted_at,
  context_memory JSONB, created_at, updated_at

settings:
  key varchar PK, value varchar

lead_interactions:
  id serial PK, lead_id FK, type, channel, content, created_at
```

### context_memory JSONB Fields
```typescript
{
  intent: string,          // buying | selling | renting | investing
  budget: string,
  urgency: string,
  financing_status: string,
  property_interest: string,
  neighborhoods: string[],
  specific_needs: string[],
  facts: string[],
  memory_nuggets: string[],
  suggested_tips: string[],
  transcript_highlights: string[],
  sentiment_label: string,
  strategy_tip: string,
  implicit_signals: string[],  // AI-detected: price sensitivity, hesitation, enthusiasm
}
```

### Required Secrets
| Secret | Purpose |
|--------|---------|
| `OPENROUTER_API_KEY` | AI intelligence extraction (gemini-2.5-flash via OpenRouter) |
| `TWILIO_ACCOUNT_SID` | Voice calls |
| `TWILIO_AUTH_TOKEN` | Voice calls |
| `TWILIO_PHONE_NUMBER` | Caller ID for outbound calls |
| `GMAIL_USER` | Gmail SMTP sender (campfireburro@gmail.com) |
| `GMAIL_APP_PASSWORD` | Gmail App Password for SMTP auth |
| `IMAP_PASS` | Gmail IMAP password for email listener |
| `DATABASE_URL` | Replit PostgreSQL |

### Optional Env Vars
| Var | Purpose |
|-----|---------|
| `AGENT_PHONE_NUMBER` | Fallback agent phone if not in settings table |
| `NEXT_PUBLIC_APP_URL` | Public URL for Twilio webhooks (auto-detected from REPLIT_DEV_DOMAIN) |

### Design Tokens
- **Primary**: `#4edea3` (emerald green)
- **Background**: `#0e1321` (near-black navy)
- **Fonts**: Manrope (headline), Inter (body), Space Grotesk (labels)
- **Glass card**: `bg-surface-container` + `border-white/5`

### Key Patterns
- **SSE Stream**: `/api/leads/[id]/stream` polls DB every 3s, sends `memory_update` events when `updated_at` changes
- **AI extraction**: All AI calls use `callOpenRouter()` in `gemini.ts` — OpenAI-compatible format at `https://openrouter.ai/api/v1/chat/completions`
- **mergeIntoMemory**: Used in `analyzeAgentNote` to merge new AI extraction into existing `context_memory` without overwriting
- **Implicit signals**: `analyzeCallTranscript` detects price sensitivity, hesitation, urgency cues, enthusiasm beyond what's explicitly stated
