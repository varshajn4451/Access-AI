# AccessAI

AccessAI is a production-ready, accessibility-first AI assistant platform designed specifically for people with disabilities. It guarantees WCAG 2.1 AAA accessibility compliance, implementing conditional Web Speech synthesis, Speech-to-Text voice commands, haptic vibration alerts, and keyboard overlays.

---

## Architecture Diagram

```
                 +---------------------------------------+
                 |          Radix UI App Shell           |
                 |      (LiveAnnouncer, SkipLink)        |
                 +-------------------+-------------------+
                                     |
                                     v
                        +------------+------------+
                        |   AccessibilityEngine   |
                        | (Haptic, Voice, Speech) |
                        +------------+------------+
                                     |
                                     v
                      +--------------+--------------+
                      |       Zustand Stores        |
                      |   (Auth, Chat, Groups, etc) |
                      +--------------+--------------+
                                     | (Socket.io / HTTP API)
                                     v
                 +-------------------+-------------------+
                 |           Express Server              |
                 |      (Rate Limiter, Auth JWT)         |
                 +-------------------+-------------------+
                                     |
             +-----------------------+-----------------------+
             |                       |                       |
             v                       v                       v
     +-------+-------+       +-------+-------+       +-------+-------+
     | Anthropic API |       | Prisma (PG15) |       |  Redis Cache  |
     | (Claude LMM)  |       |  (Postgres)   |       |   (TTL 5m)    |
     +---------------+       +---------------+       +---------------+
```

---

## Prerequisites

- **Node.js**: v20.x LTS
- **PostgreSQL**: v15.x
- **Redis**: v7.x

---

## Local Setup

### 1. Install Workspace Dependencies
From the repository root directory, run:
```bash
npm install
```

### 2. Configure Environment Secrets
Create a `.env` file inside `apps/api/.env` matching the following configuration parameters:
```ini
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/accessai?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="8f9c1df5c4a169b2d6a54f0aefc902c6efd6eb0b4b219e2e6d5a1b3c4d5e6f7a"
JWT_EXPIRES_IN="7d"
PORT=3001
ANTHROPIC_API_KEY="your-anthropic-key-here"
```

Configure `apps/web/.env.local`:
```ini
VITE_API_URL=http://localhost:3001
VITE_WS_URL=ws://localhost:3001
```

### 3. Setup Database Schema and Migrations
Run the migrations command:
```bash
npx prisma migrate dev --schema=apps/api/prisma/schema.prisma
```

### 4. Seed Database
Load sample records for users, events, and chatrooms:
```bash
npx prisma db seed --schema=apps/api/prisma/schema.prisma
```

### 5. Launch Application Servers
To start the API server (Port 3001):
```bash
npm run dev:api
```

To start the React frontend (Port 3000):
```bash
npm run dev:web
```

---

## Demo User Credentials

All accounts share the password: `password123`.

| Profile Type | Email Address | Accessibility Defaults |
| :--- | :--- | :--- |
| **Deaf / Hard of Hearing** | `deaf@accessai.com` | High vibration alerts, haptics enabled, TTS off |
| **Blind / Visually Impaired** | `blind@accessai.com` | Screen reader mode on, TTS speech output auto-speak, haptics off |
| **Motor Impaired** | `motor@accessai.com` | High contrast colors active, large text on, speech listening on |

---

## Voice Commands Cheat Sheet

All vocalizations are case-insensitive and support partial triggers. Toggle microphone listening using **Alt+V**.

- **Navigation**:
  - `go to chat` / `open chat`
  - `go to events` / `open events`
  - `go to groups` / `open groups`
  - `go to settings` / `open settings`
  - `go back` (browser back)
- **AI Chatbot**:
  - `new conversation` (start fresh chat)
  - `send [message]` (submit speech input)
  - `read last message` (reads Claude's response aloud)
  - `clear` (wipes textarea)
- **Event Manager**:
  - `what events are happening today` (filter list)
  - `what events are happening tomorrow` (filter list)
  - `book [event name]` (registers for matching event)
  - `show my bookings` (switches tab)
  - `cancel booking` (cancels modal)
- **Group Messenger**:
  - `switch to [channel name]` (active channel swap)
  - `send message [content]` (sends message to group)
  - `read last message` (reads last group message)
  - `read all messages` (reads last 5 messages in channel)
- **Global Actions**:
  - `help` (vocal list of options)
  - `stop` (halts TTS speech and recognition)
  - `read page` (reads main content area)

---

## Keyboard Shortcuts

- **Alt+1**: Focus & Navigate to Chat
- **Alt+2**: Focus & Navigate to Events
- **Alt+3**: Focus & Navigate to Groups
- **Alt+A**: Toggle Accessibility Settings Panel
- **Alt+V**: Toggle Voice Input Microphone
- **Alt+R**: Vocalize main page content
- **Escape**: Close dialogues, halt speech synthesizer, stop listening
