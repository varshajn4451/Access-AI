# AccessAI

AccessAI is a production-ready, accessibility-first AI assistant platform designed specifically for people with disabilities. It guarantees WCAG 2.1 AAA accessibility compliance, implementing conditional Web Speech synthesis, Speech-to-Text voice commands, haptic vibration alerts, and keyboard overlays.

## ✨ Recent Updates (BridgeAI Integration & Polish)

- **Premium UI Overhaul**: Implemented a modern, glassmorphic layout with a deep background (`#09090b`) and vibrant, accessible focus rings across all navigation and authentication components.
- **Robust SMS/Twilio & Firebase Mock Modes**: The application gracefully falls back to console logging (Mock Mode) when Twilio SMS or Firebase credentials are unconfigured or act as placeholders, preventing runtime crashes.
- **Enhanced Sensory Adapters**:
  - **Morse Code**: Reduced ghost-tap errors (filtering <40ms inputs) and added a subtle animated glowing border on the Morse Zone for users with partial vision.
  - **Haptics**: Robust fallback mechanisms if the browser blocks `navigator.vibrate`.
- **AI Safety Guardrails**: Built-in system prompt constraints for the AI Chatbot to politely decline harmful content or medical/legal/financial advice.
- **PWA Ready**: Manifests and basic configurations are enabled to support local tunneling (`ngrok`/`localtunnel`) and native mobile-like PWA installation.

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

### 6. Code Quality (Linting & Formatting)

To check the entire codebase for ESLint and Prettier issues, run:

```bash
npm run lint
```

To automatically format the code using Prettier, run:

```bash
npm run format
```

Husky is also configured to run `lint-staged` before every commit, automatically verifying and formatting any staged files.

### 7. Production Build

To test the production build compilation for both apps, run:

```bash
npm run build:api
npm run build:web
```

---

## Complete Scripts Usage

Below is the complete list of run commands available via `package.json` for development, building, testing, and operations:

| Command              | Description                                                                      |
| :------------------- | :------------------------------------------------------------------------------- |
| `npm run dev`        | Runs `./dev.sh` to start both the API and Web applications concurrently.         |
| `npm run dev:api`    | Starts only the backend Express API server in development mode.                  |
| `npm run dev:web`    | Starts only the frontend React application in development mode.                  |
| `npm run build:api`  | Compiles the backend TypeScript into the `dist` folder.                          |
| `npm run build:web`  | Builds the frontend application for production deployment.                       |
| `npm run test:api`   | Runs unit tests for the backend API workspace.                                   |
| `npm run test:web`   | Runs unit tests for the frontend Web workspace.                                  |
| `npm run test`       | Runs tests across all workspaces concurrently.                                   |
| `npm run db:migrate` | Runs Prisma schema migrations against the SQLite database.                       |
| `npm run db:seed`    | Populates the database with initial demo data.                                   |
| `npm run lint`       | Scans for syntax issues and enforces ESLint rules across `.ts` and `.tsx` files. |
| `npm run format`     | Enforces code styling uniformly utilizing Prettier.                              |
| `npm run prepare`    | Invokes Husky setup. (Automatically executed upon initial `npm install`)         |

---

## Demo User Accounts

In development mode, the OTP is returned directly in the API response (no SMS gateway needed).

| Name             | Phone           | Profile | How to get OTP                                 |
| :--------------- | :-------------- | :------ | :--------------------------------------------- |
| **Arun Kumar**   | `+911111111111` | Deaf    | Returned in `POST /api/auth/send-otp` response |
| **Meera Sharma** | `+912222222222` | Motor   | Returned in `POST /api/auth/send-otp` response |
| **Rajan Iyer**   | `+913333333333` | Blind   | Returned in `POST /api/auth/send-otp` response |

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
