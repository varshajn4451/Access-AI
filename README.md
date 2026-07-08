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
             |                                               |
             v                                               v
     +---------------+                               +---------------+
     |  Gemini API   |                               | Prisma SQLite |
     | (Gemini LMM)  |                               |   (dev.db)    |
     +---------------+                               +---------------+
```

---

## Prerequisites

- **Node.js**: v20.x LTS

---

## Local Setup

### 1. Install Workspace Dependencies
From the repository root directory, run:
```bash
npm install
```

### 2. Configure Environment Secrets
A root-level `.env` file is already created based on `.env.example`.
For the API and Web apps, the local configurations are preconfigured in:
- `apps/api/.env` (configured for SQLite and mock AI credentials)
- `apps/web/.env.local` (configured for frontend API routes)

### 3. Setup Database Schema and Migrations
Run the migrations command from the root directory:
```bash
npm run db:migrate
```

### 4. Seed Database
Load sample records (users, events, and chatrooms) from the root directory:
```bash
npm run db:seed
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

## Demo User Accounts

In development mode, the OTP is returned directly in the API response (no SMS gateway needed).

| Name | Phone | Profile | How to get OTP |
| :--- | :--- | :--- | :--- |
| **Arun Kumar** | `+911111111111` | Deaf | Returned in `POST /api/auth/send-otp` response |
| **Meera Sharma** | `+912222222222` | Motor | Returned in `POST /api/auth/send-otp` response |
| **Rajan Iyer** | `+913333333333` | Blind | Returned in `POST /api/auth/send-otp` response |

### Auth Flow
1. Enter phone number at `/auth/phone`
2. Select accessibility profile at `/auth/profile`
3. Enter OTP at `/auth/otp` (check dev banner or API response for the code)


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
