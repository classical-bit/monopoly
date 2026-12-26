# Monopoly

A monorepo containing a real-time multiplayer Monopoly web game (with a standalone solo demo mode) and an offline-first digital banker companion for physical Monopoly games.

## Repository Structure

```text
.
├── .github/workflows/pages.yml   # GitHub Pages deployment for the client demo + banker app
├── banker/                       # Standalone digital banker companion (no build step)
│   └── README.md
└── game/
    ├── ReadMe.md                 # Target/planned production architecture notes
    ├── System Architecture.jpg
    ├── UI Architecture.jpg
    ├── client/                   # React 19 + TypeScript + Vite web client
    └── server/                   # Go 1.24 + Gorilla WebSocket authoritative game server
        └── Dockerfile
```

## Components

- **Game Server (`game/server`)** — Authoritative Go WebSocket server managing rooms, turn rotation, dice rolls, property ownership, rent, taxes, and Jail on a classic 40-tile board.
- **Web Client (`game/client`)** — React + TypeScript + Vite frontend featuring:
  - Live multiplayer rooms backed by the Go WebSocket server
  - Standalone solo demo mode with AI bots (`?demo=1`, no backend required)
  - Direct link to the Banker companion app from the top bar (`./banker/`)
- **Banker Companion (`banker`)** — Lightweight, zero-dependency, offline-first digital banker for physical Monopoly games (2–8 players, `+GO`, transfers, Free Parking pot, undoable ledger, light/dark theme, `localStorage` persistence). See [banker/README.md](banker/README.md).

## Prerequisites

- **Go** `1.24+` (to run the game server locally without Docker)
- **Node.js** `22+` and **npm** (to run/build the web client)
- **Docker** (optional, for containerized server runs/deployment)
- **Python 3** (optional, to serve `banker/` locally)

## Running Locally

### 1. Multiplayer Game Server

**Using Go:**

```bash
cd game/server
go run ./cmd/api/main.go
```

The server listens on `:8080` and exposes the WebSocket endpoint at `ws://localhost:8080/ws/game`.

**Using Docker:**

```bash
cd game/server
docker build -t monopoly-server .
docker run -p 8080:8080 monopoly-server
```

### 2. Web Client

```bash
cd game/client
npm install
npm run dev
```

Because `base: '/monopoly/'` is set in [game/client/vite.config.ts](game/client/vite.config.ts), the app is served at:

- **Multiplayer lobby:** `http://localhost:5173/monopoly/`
- **Solo demo mode (no server needed):** `http://localhost:5173/monopoly/?demo=1` (or use the demo button in the lobby)

Development connects to `VITE_WS_URL` from [game/client/.env.development](game/client/.env.development):

```env
VITE_WS_URL=ws://localhost:8080/ws/game
```

Other client scripts:

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run lint` | Run Oxlint checks |
| `npm run preview` | Preview the production build locally |

### 3. Digital Banker App

Open [banker/index.html](banker/index.html) directly in a browser, or serve it statically:

```bash
cd banker
python3 -m http.server 8000
```

## Configuration

| Variable | Where | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `VITE_WS_URL` | `game/client` (build-time / Vite env) | `ws://localhost:8080/ws/game` | WebSocket URL used by the client for live multiplayer |

> **Note:** `VITE_WS_URL` is embedded at **build time** by Vite. Use `wss://` when the frontend is served over HTTPS.

## Deployment

### GitHub Pages (Client Demo + Banker App)

Static deployment is automated by [.github/workflows/pages.yml](.github/workflows/pages.yml).

1. In your GitHub repository settings, go to **Pages** and set **Source** to **GitHub Actions**.
2. Push to `main` (or trigger the **Deploy demo to GitHub Pages** workflow manually via `workflow_dispatch`).
3. The workflow runs `npm ci && npm run build` in `game/client`, copies `banker/` into `game/client/dist/banker`, and publishes the artifact to GitHub Pages.

Published routes (assuming the repository is named `monopoly`):

- **Game client:** `https://<user>.github.io/monopoly/`
- **Solo demo:** `https://<user>.github.io/monopoly/?demo=1`
- **Banker app:** `https://<user>.github.io/monopoly/banker/`

> If you fork/rename the repository or use a custom root domain, update `base` in [game/client/vite.config.ts](game/client/vite.config.ts) to match the deployed path (e.g., `'/'` for a custom domain or `'/your-repo/'`).

To connect a deployed client to a hosted game server, pass `VITE_WS_URL` during the build step (for example, as a repository variable or env var in the workflow):

```bash
VITE_WS_URL=wss://your-server.example.com/ws/game npm run build
```

### Game Server (Docker)

[game/server/Dockerfile](game/server/Dockerfile) builds a minimal Alpine image with a statically compiled Go binary listening on port `8080`.

```bash
cd game/server
docker build -t monopoly-server .
docker run -p 8080:8080 monopoly-server
```

Deploy the image to any container platform that supports long-lived WebSocket connections (such as Fly.io, Railway, Render, Cloud Run, or a VPS behind Caddy/Nginx with TLS). Point `VITE_WS_URL` at `wss://<your-host>/ws/game`.

## WebSocket Protocol

**Endpoint:**

```text
GET /ws/game?room=<room_id>&player=<player_id>&name=<player_name>
```

- `room` and `player` are required query parameters (returns `400` if missing).
- Joining a nonexistent `room` creates it automatically; joining an existing room adds the player with `$1500` starting cash (or reconnects them if `player` already exists).

**Client → Server payload:**

```json
{
  "action": "ROLL_DICE",
  "player_id": "player-1"
}
```

Supported actions:

- `ROLL_DICE` — Roll two 6-sided dice, move, collect `+$200` when passing `GO`, pay tax/rent, or get sent to Jail.
- `BUY_PROPERTY` — Purchase the unowned property/railroad/utility the player landed on if balance allows.
- `END_TURN` — Advance `current_turn` to the next player and reset `has_rolled`.

**Server → Client payload:**

- On join and after each valid action, the server broadcasts the full `GameState` JSON (`game_id`, `players`, `board`, `current_turn`, `has_rolled`, `dice1`, `dice2`, `last_message`) to all clients in the room.
- On invalid action (e.g., acting out of turn or rolling twice), the server replies to the sender with `{"error": "<message>"}`.

## Current MVP Notes & Planned Architecture

- Game rooms and state currently live **in memory** inside `GameHub`; restarting the server clears active games.
- The server port is currently hardcoded to `:8080` and WebSocket `CheckOrigin` allows all origins (`true`).
- Rent is simplified to `max(10, price / 5)`. Taxes are `$200` (Income Tax) and `$100` (Luxury Tax).
- For the planned production architecture (PostgreSQL persistence, Redis state/PubSub, JWT authentication, and REST lobby endpoints), see [game/ReadMe.md](game/ReadMe.md).
