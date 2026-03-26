# Smart Lead — AI-Powered Real Estate Lead Intelligence

## What Is Smart Lead?

Smart Lead is a real-time lead management and intelligence platform built for real estate agents in Springfield, MO. It combines AI-driven lead profiling, live call transcription, intelligent email drafting, and local market analytics into a single dashboard — giving agents a decisive edge in converting leads to closings.

The core idea: every interaction with a lead (call, email, note) is processed by AI to build a living "Cognitive Core" — a structured memory of that lead's preferences, budget, urgency, neighborhoods of interest, and implicit behavioral signals. This means the agent always has context at their fingertips, not scattered across notebooks and CRMs.

---

## The Problem We Solve

Real estate is a speed-and-relationship game. Agents juggle dozens of leads across calls, emails, and showings. Critical details get lost. Follow-ups slip. The National Association of Realtors reports that 78% of buyers work with the first agent who responds — yet most agents lack tools that surface the right information at the right moment.

Smart Lead solves this by:

- **Automatically extracting intelligence** from every communication — no manual data entry
- **Detecting implicit signals** like hesitation, price sensitivity, or enthusiasm that agents might miss
- **Enforcing follow-up discipline** with a 3-3-3 rule engine (3 contacts in 3 days via 3 channels)
- **Providing hyper-local Springfield, MO market context** — school districts, neighborhoods, commute data — tailored to each lead's interests

---

## Key Features

### 1. Cognitive Core (AI Memory Engine)

Every lead has a persistent, AI-maintained memory profile stored as structured JSON. When an email arrives, a call ends, or an agent logs a note, Gemini 2.5 Flash (via OpenRouter) extracts:

- **Intent** (buying, selling, investing, leasing)
- **Budget and financing status**
- **Neighborhoods and property preferences**
- **Personal facts** ("wife loves Republic R-3 schools," "has two dogs")
- **Implicit signals** (price sensitivity, urgency cues, hesitation patterns)
- **Strategy tips** for the next interaction

This memory is cumulative — each new interaction merges into the existing profile, building richer context over time without overwriting previous intelligence.

### 2. Live Call Transcription & Voice Bridge

Smart Lead integrates with Twilio to create a seamless call bridge:

- **Outbound**: The app calls the agent first, then bridges to the lead — both sides recorded
- **Inbound**: When a lead calls the Twilio number, the agent is notified and bridged into a conference
- **Live transcription** streams to the dashboard in real time via Server-Sent Events (SSE), with a dismissible transcript panel that scrolls naturally with the page
- **Post-call AI processing** automatically extracts structured intelligence from the transcript and merges it into the lead's Cognitive Core

The live transcript panel appears on the lead's profile during active calls, showing the conversation as it happens with a "Gemini listening" indicator.

### 3. AI Email Drafting with Style Learning

The email system doesn't just generate generic templates — it learns the agent's writing voice:

- Agents can paste sample emails into Settings to teach the AI their tone and style
- When drafting, Gemini analyzes the lead's full Cognitive Core (budget, preferences, relationship history) to produce a contextually relevant email
- The preview dialog lets agents review, edit, and send directly through Gmail SMTP
- Every sent email is logged as an interaction in the lead's history

### 4. Springfield, MO Local Intelligence

When the AI detects interest signals in communications, it automatically generates hyper-local intelligence cards:

- **Pet owner detected** → nearby dog parks, pet-friendly neighborhoods
- **Has children** → Republic R-3 vs. Springfield Public school district comparisons
- **Employer mentioned** → commute time estimates to major Springfield employers
- **Neighborhood interest** → median prices, inventory levels, days-on-market for that area

This transforms generic lead management into locally-informed advisory conversations.

### 5. Stale Fact Detection

The AI scans lead profiles for time-sensitive information and flags it:

- Auction deadlines approaching
- Rate lock expirations
- Listings that may have sold since last contact
- Date-referenced commitments that have passed

Stale facts appear with orange strikethrough warnings so agents never reference outdated information.

### 6. Speed-to-Lead & Follow-Up Engine

- **Critical Window Alert**: New leads trigger a timed alert — the app shows exactly how much time has passed since the lead arrived, with a prominent "CALL NOW" button
- **3-3-3 Rule Engine**: Leads that haven't been contacted in 3+ days are flagged as "Stale" with re-engagement prompts
- **Sentiment Velocity**: A visual indicator showing how the lead's engagement trend is moving (improving, declining, or flat)

### 7. Dynamic Property Inventory

A live inventory page pulls Springfield, MO property listings from the PostgreSQL database, displaying:

- Address, price, bedrooms, bathrooms, square footage
- Property type and direct listing links
- Data seeded from real Springfield market listings

### 8. Client Interaction Logs

A dedicated page showing the full history of all lead interactions across channels — calls, emails, notes, and AI-generated intelligence events — providing a complete audit trail.

### 9. Market Pulse Dashboard

A Springfield-focused market analytics view with local market trends, pricing data, and inventory metrics to keep agents informed about their territory.

---

## Technical Architecture

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 14 (App Router, TypeScript) |
| Styling | Tailwind CSS v3 with custom design tokens |
| Database | PostgreSQL (Replit-managed) |
| AI | Google Gemini 2.5 Flash via OpenRouter API |
| Voice | Twilio (voice bridge, recording, transcription) |
| Email Out | Gmail SMTP via Nodemailer |
| Email In | IMAP polling via imapflow + mailparser |
| Real-time | Server-Sent Events (SSE) for live updates |
| PWA | next-pwa (installable, service worker) |

### Design System

The UI follows a "High-Tech Obsidian" aesthetic — dark surfaces with emerald green (#4edea3) accents, glass-card depth effects, and a "no-line" philosophy where hierarchy is communicated through surface elevation and opacity rather than visible borders. Typography uses Manrope for headlines, Inter for body text, and Space Grotesk for labels and data.

---

## How the AI Pipeline Works

```
Lead Communication (email / call / note)
        │
        ▼
   Gemini 2.5 Flash extracts structured intelligence
        │
        ▼
   Merge into existing Cognitive Core (cumulative, non-destructive)
        │
        ├── Stale Fact Detection (time-sensitive flagging)
        ├── Local Intel Generation (Springfield-specific context)
        └── Strategy Tip Update (next-best-action recommendation)
        │
        ▼
   SSE pushes update to dashboard in real time (~3 seconds)
```

---

## Demo Walkthrough

The app includes a built-in demo endpoint (`/api/demo/inject`) that lets evaluators simulate the AI pipeline without requiring live Twilio or email infrastructure:

1. **Select a lead** from the Activity Pulse sidebar (e.g., Julian Chen — a stale commercial lease lead)
2. **View the Cognitive Core** — see the AI's current understanding of the lead's preferences, budget, and relationship context
3. **Simulate a call transcript** — inject sample conversation text and watch the AI extract new intelligence in real time
4. **See the live transcript** stream into the lead's profile during an active call
5. **Watch the memory update** — budget changes, new neighborhood interests, and implicit signals appear automatically
6. **Draft an AI email** — the system generates a contextually-aware follow-up referencing everything learned from the call
7. **Review the strategy tip** — the AI recommends the next best action based on all accumulated intelligence
8. **Check the inventory page** — browse live Springfield, MO property listings from the database

---

## What Makes This Different

1. **Cumulative AI Memory** — Not just a CRM with notes. Every interaction builds a richer, structured profile that the AI references for future recommendations.

2. **Implicit Signal Detection** — Goes beyond what the lead explicitly says. The AI detects hesitation, enthusiasm, price sensitivity, and urgency cues from natural conversation.

3. **Hyper-Local Intelligence** — Not generic real estate data. Springfield, MO school districts, neighborhoods, dog parks, and commute times — automatically surfaced based on detected interests.

4. **Style-Adaptive Email** — The AI learns the agent's voice from sample emails, producing drafts that sound like the agent, not a chatbot.

5. **Real-Time Pipeline** — From call ending to intelligence appearing on the dashboard: typically a few seconds via SSE streaming, depending on AI processing time and network conditions.

6. **Zero Manual Entry** — The agent talks, emails, and takes notes naturally. The AI does all the structured data extraction automatically.

---

## Built For Springfield, MO

This isn't a generic national platform. Smart Lead is purpose-built for the Springfield market:

- Local neighborhoods: Battlefield, Republic, Midtown, Heights District
- School district intelligence: Republic R-3, Springfield Public Schools
- Local employer commute data
- Springfield-specific property inventory
- Market pulse analytics tuned to the local market

The platform demonstrates how AI can be hyper-localized to give agents in a specific market a genuine competitive advantage.

---

*Built with Next.js, Gemini AI, Twilio, and PostgreSQL on Replit.*
