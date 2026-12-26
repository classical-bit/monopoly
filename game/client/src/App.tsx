import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEMO_PLAYER_ID,
  createDemoGame,
  stepDemoGame,
} from "./demoEngine";
import "./App.css";

interface Player {
  id: string;
  name: string;
  position: number;
  balance: number;
}

interface Tile {
  id: number;
  name: string;
  short?: string;
  price: number;
  color?: string;
  kind?: string;
  owner?: string;
}

interface GameState {
  game_id: string;
  players: Player[];
  board: Tile[];
  current_turn: number;
  has_rolled: boolean;
  dice1: number;
  dice2: number;
  last_message: string;
}

interface LogEntry {
  id: number;
  text: string;
  color: string;
  isError?: boolean;
}

const PLAYER_COLORS = [
  "#EF4444", // Red
  "#3B82F6", // Blue
  "#22C55E", // Green
  "#EAB308", // Yellow
  "#8B5CF6", // Purple
  "#EC4899", // Pink
];

const DARK_TEXT_COLORS = new Set(["#87CEEB", "#FF69B4", "#FF8C00", "#EAB308", "#A78BFA"]);

function getStripTextColor(bg: string): string {
  return DARK_TEXT_COLORS.has(bg.toUpperCase()) ? "#111827" : "#FFFFFF";
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[2, 2]],
  2: [
    [1, 3],
    [3, 1],
  ],
  3: [
    [1, 3],
    [2, 2],
    [3, 1],
  ],
  4: [
    [1, 1],
    [1, 3],
    [3, 1],
    [3, 3],
  ],
  5: [
    [1, 1],
    [1, 3],
    [2, 2],
    [3, 1],
    [3, 3],
  ],
  6: [
    [1, 1],
    [1, 3],
    [2, 1],
    [2, 3],
    [3, 1],
    [3, 3],
  ],
};

function BrandIcon() {
  return (
    <svg
      className="brand-icon"
      viewBox="0 0 64 64"
      width="28"
      height="28"
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="12" fill="#111111" />
      <rect
        x="10"
        y="10"
        width="44"
        height="44"
        rx="5"
        fill="none"
        stroke="#F5F4F0"
        strokeWidth="2.5"
      />
      <g stroke="#F5F4F0" strokeWidth="2" opacity="0.42">
        <line x1="21" y1="10" x2="21" y2="16" />
        <line x1="32" y1="10" x2="32" y2="16" />
        <line x1="43" y1="10" x2="43" y2="16" />
        <line x1="21" y1="48" x2="21" y2="54" />
        <line x1="32" y1="48" x2="32" y2="54" />
        <line x1="43" y1="48" x2="43" y2="54" />
        <line x1="10" y1="21" x2="16" y2="21" />
        <line x1="10" y1="32" x2="16" y2="32" />
        <line x1="10" y1="43" x2="16" y2="43" />
        <line x1="48" y1="21" x2="54" y2="21" />
        <line x1="48" y1="32" x2="54" y2="32" />
        <line x1="48" y1="43" x2="54" y2="43" />
      </g>
      <rect
        x="21"
        y="21"
        width="22"
        height="22"
        rx="4"
        fill="none"
        stroke="#F5F4F0"
        strokeWidth="2.2"
      />
      <circle cx="27" cy="27" r="2.1" fill="#F5F4F0" />
      <circle cx="37" cy="27" r="2.1" fill="#F5F4F0" />
      <circle cx="32" cy="32" r="2.1" fill="#F5F4F0" opacity="0.48" />
      <circle cx="27" cy="37" r="2.1" fill="#F5F4F0" />
      <circle cx="37" cy="37" r="2.1" fill="#F5F4F0" />
    </svg>
  );
}

function DieFace({ value }: { value: number }) {
  const pips = PIP_POSITIONS[value];
  if (!pips) {
    return <div className="die die-empty">-</div>;
  }
  return (
    <div className="die" aria-label={`Die showing ${value}`}>
      {pips.map(([row, col], idx) => (
        <span
          key={idx}
          className="pip"
          style={{ gridRow: row, gridColumn: col }}
        />
      ))}
    </div>
  );
}

interface Placement {
  tileArea: string;
  stripArea?: string;
  stripClass?: string;
}

// Clockwise 40-tile perimeter mapped onto a 13x13 CSS grid:
// Row/Col 1 and 13 hold the external color+price strips.
// Row/Col 2..12 hold the 11x11 ring of square tiles.
// Corner 0 (GO) = top-left (2 / 2), matching monopoly-game.io/en.
function getTilePlacement(id: number): Placement {
  if (id === 0) return { tileArea: "2 / 2" };
  if (id > 0 && id < 10) {
    const col = 2 + id;
    return {
      tileArea: `2 / ${col}`,
      stripArea: `1 / ${col}`,
      stripClass: "ext-strip-top",
    };
  }
  if (id === 10) return { tileArea: "2 / 12" };
  if (id > 10 && id < 20) {
    const row = 2 + (id - 10);
    return {
      tileArea: `${row} / 12`,
      stripArea: `${row} / 13`,
      stripClass: "ext-strip-right",
    };
  }
  if (id === 20) return { tileArea: "12 / 12" };
  if (id > 20 && id < 30) {
    const col = 12 - (id - 20);
    return {
      tileArea: `12 / ${col}`,
      stripArea: `13 / ${col}`,
      stripClass: "ext-strip-bottom",
    };
  }
  if (id === 30) return { tileArea: "12 / 2" };
  if (id > 30 && id < 40) {
    const row = 12 - (id - 30);
    return {
      tileArea: `${row} / 2`,
      stripArea: `${row} / 1`,
      stripClass: "ext-strip-left",
    };
  }
  return { tileArea: "auto" };
}

export default function App() {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [activityLog, setActivityLog] = useState<LogEntry[]>([]);
  const logSeq = useRef(0);
  const lastSeenMessage = useRef<string>("");
  const feedRef = useRef<HTMLDivElement | null>(null);

  const [playerId] = useState(() => {
    const cachedId = sessionStorage.getItem("monopoly_game_player_id");
    if (cachedId) return cachedId;

    return "p_" + Math.random().toString(36).substring(2, 9);
  });
  const [playerName, setPlayerName] = useState(
    () => sessionStorage.getItem("monopoly_game_player_name") || "Guest"
  );
  const [joined, setJoined] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ws = useRef<WebSocket | null>(null);

  const pushLog = useCallback((text: string, color: string, isError = false) => {
    logSeq.current += 1;
    setActivityLog((prev) =>
      [...prev, { id: logSeq.current, text, color, isError }].slice(-60)
    );
  }, []);

  const connectToRoom = useCallback(
    (nameOverride?: string) => {
      const nameToUse = (nameOverride ?? playerName).trim();
      if (!nameToUse) return;

      sessionStorage.setItem("monopoly_game_player_id", playerId);
      sessionStorage.setItem("monopoly_game_player_name", nameToUse);
      setError(null);
      const wsUrl = import.meta.env.VITE_WS_URL || `ws://localhost:8080/ws/game`;
      ws.current = new WebSocket(
        `${wsUrl}?room=global_lobby&player=${playerId}&name=${encodeURIComponent(nameToUse)}`
      );

      ws.current.onopen = () => {
        setJoined(true);
      };
      ws.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data && typeof data === "object" && "error" in data) {
            const msg = String(data.error);
            setError(msg);
            pushLog(msg, "#DC2626", true);
            return;
          }
          const next = data as GameState;
          setError(null);
          setGameState(next);
          if (next.last_message && next.last_message !== lastSeenMessage.current) {
            lastSeenMessage.current = next.last_message;
            const activeColor =
              PLAYER_COLORS[next.current_turn % PLAYER_COLORS.length] || "#6366F1";
            pushLog(next.last_message, activeColor);
          }
        } catch (err) {
          console.error("Payload parsing error:", err);
        }
      };
      ws.current.onerror = (err) => {
        console.error("WebSocket transport breakdown:", err);
        setError("Check connection!");
      };
      ws.current.onclose = () => {
        setJoined(false);
      };
    },
    [playerId, playerName, pushLog]
  );

  const activePlayerId = demoMode ? DEMO_PLAYER_ID : playerId;

  const startDemo = useCallback(
    (nameOverride?: string) => {
      if (ws.current) {
        ws.current.close();
        ws.current = null;
      }
      const initial = createDemoGame(nameOverride ?? playerName);
      logSeq.current = 0;
      lastSeenMessage.current = initial.last_message;
      setActivityLog([
        { id: 0, text: initial.last_message, color: PLAYER_COLORS[0] },
      ]);
      setError(null);
      setDemoMode(true);
      setGameState(initial);
      setJoined(true);
    },
    [playerName]
  );

  const exitDemo = useCallback(() => {
    setDemoMode(false);
    setJoined(false);
    setGameState(null);
    setActivityLog([]);
    lastSeenMessage.current = "";
    setError(null);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "1") {
      startDemo();
      return;
    }
    if (sessionStorage.getItem("monopoly_game_player_id")) {
      connectToRoom();
    }
    return () => {
      if (ws.current) {
        ws.current.close();
      }
    };
    // Only attempt auto-reconnect or demo launch once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically log state messages when in demo mode
  useEffect(() => {
    if (!demoMode || !gameState) return;
    if (
      gameState.last_message &&
      gameState.last_message !== lastSeenMessage.current
    ) {
      lastSeenMessage.current = gameState.last_message;
      const activeColor =
        PLAYER_COLORS[gameState.current_turn % PLAYER_COLORS.length] ||
        "#6366F1";
      pushLog(gameState.last_message, activeColor);
    }
  }, [demoMode, gameState, pushLog]);

  // Run simple AI turns for Maya & Alex in demo mode
  useEffect(() => {
    if (!demoMode || !gameState) return;
    const active = gameState.players[gameState.current_turn];
    if (!active || active.id === DEMO_PLAYER_ID) return;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (!prev) return prev;
        const curr = prev.players[prev.current_turn];
        if (!curr || curr.id === DEMO_PLAYER_ID) return prev;

        if (!prev.has_rolled) {
          return stepDemoGame(prev, curr.id, "ROLL_DICE");
        }
        const tile = prev.board[curr.position];
        if (
          tile &&
          tile.price > 0 &&
          !tile.owner &&
          curr.balance >= tile.price &&
          curr.balance - tile.price >= 150
        ) {
          return stepDemoGame(prev, curr.id, "BUY_PROPERTY");
        }
        return stepDemoGame(prev, curr.id, "END_TURN");
      });
    }, 900);

    return () => window.clearTimeout(timer);
  }, [demoMode, gameState]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [activityLog]);

  const sendAction = (action: string) => {
    if (demoMode) {
      setGameState((prev) =>
        prev ? stepDemoGame(prev, DEMO_PLAYER_ID, action) : prev
      );
      return;
    }
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ action, player_id: playerId }));
    } else {
      setError("Action dropped: Connection context lost.");
    }
  };

  if (!joined) {
    return (
      <div className="join-page">
        <header className="topbar">
          <div className="brand">
            <BrandIcon />
            <span>Monopoly Online</span>
          </div>
          <div className="topbar-meta">
            <span className="mode-pill">Classic</span>
            <a href="./banker/" className="banker-link">
              Banker ↗
            </a>
          </div>
        </header>

        <div className="join-container">
          <div className="join-card">
            <div className="join-eyebrow">Quick Start · 40-Tile Board</div>
            <h1 className="join-title">Roll Dice. Bankrupt Your Friends.</h1>
            <p className="join-subtitle">
              Pick a handle to join the lobby and play directly in your browser.
            </p>
            {error && <div className="error-banner">{error}</div>}
            <form
              className="join-form"
              onSubmit={(e) => {
                e.preventDefault();
                connectToRoom();
              }}
            >
              <input
                className="join-input"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name"
                maxLength={20}
              />
              <button type="submit" className="join-button">
                Play Now →
              </button>
              <button
                type="button"
                className="demo-button"
                onClick={() => startDemo()}
              >
                Try Solo Demo (vs Bots)
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const players = gameState?.players ?? [];
  const activePlayer = gameState ? players[gameState.current_turn] : undefined;
  const isMyTurn = activePlayer?.id === activePlayerId;
  const playerColorMap = new Map(
    players.map((p, idx) => [p.id, PLAYER_COLORS[idx % PLAYER_COLORS.length]])
  );

  const currentTile =
    activePlayer && gameState
      ? gameState.board[activePlayer.position]
      : undefined;
  const canBuyCurrent = Boolean(
    isMyTurn &&
      currentTile &&
      currentTile.price > 0 &&
      !currentTile.owner &&
      activePlayer &&
      activePlayer.balance >= currentTile.price
  );

  return (
    <div className="game-shell">
      <header className="topbar">
        <div className="brand">
          <BrandIcon />
          <span>Monopoly Online</span>
        </div>
        <div className="topbar-meta">
          <span className={`mode-pill ${demoMode ? "mode-pill-demo" : ""}`}>
            {demoMode ? "Demo" : "Classic"}
          </span>
          <a href="./banker/" className="banker-link">
            Banker ↗
          </a>
          {gameState && <span className="room-pill">{gameState.game_id}</span>}
          {demoMode && (
            <button type="button" className="exit-demo-btn" onClick={exitDemo}>
              Exit Demo
            </button>
          )}
        </div>
      </header>

      <main className="game-layout">
        {/* Left Sidebar: Player Cards + Turn Controls */}
        <aside className="sidebar">
          {gameState && (
            <>
              <div className="player-cards">
                {players.map((p, index) => {
                  const color = PLAYER_COLORS[index % PLAYER_COLORS.length];
                  const isTurn = gameState.current_turn === index;
                  const ownedTiles = gameState.board.filter(
                    (t) => t.owner === p.id
                  );

                  return (
                    <div
                      key={p.id}
                      className={`player-card ${isTurn ? "player-card-active" : ""}`}
                      style={{ ["--player-color" as string]: color }}
                    >
                      <div className="player-card-top">
                        <div className="player-identity">
                          <span
                            className={`bullseye-token ${
                              isTurn ? "bullseye-token-active" : ""
                            }`}
                            style={{ ["--tok" as string]: color }}
                          />
                          <span className="player-name">{p.name}</span>
                          {p.id === activePlayerId && (
                            <span className="player-you">(you)</span>
                          )}
                        </div>
                        <span className="player-balance">
                          ${p.balance.toLocaleString()}
                        </span>
                      </div>

                      <div className="player-card-meta">
                        <span>
                          {ownedTiles.length}{" "}
                          {ownedTiles.length === 1 ? "prop" : "props"}
                        </span>
                        {ownedTiles.length > 0 && (
                          <div className="prop-dots">
                            {ownedTiles.map((t) => (
                              <span
                                key={t.id}
                                className="prop-dot"
                                title={t.name}
                                style={{
                                  backgroundColor: t.color ?? "#6B7280",
                                }}
                              />
                            ))}
                          </div>
                        )}
                        {isTurn && <span className="turn-badge">Turn</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              <hr className="sidebar-divider" />

              <div className="turn-status">
                <span
                  className="turn-status-dot"
                  style={{
                    backgroundColor: activePlayer
                      ? playerColorMap.get(activePlayer.id)
                      : "#94a3b8",
                  }}
                />
                <span>
                  {isMyTurn
                    ? gameState.has_rolled
                      ? "Buy property or end your turn"
                      : "Your turn to roll"
                    : `Waiting for ${activePlayer?.name ?? "player"}...`}
                </span>
              </div>

              {error && <div className="error-banner">{error}</div>}

              <div className="controls-group">
                <button
                  disabled={!isMyTurn || gameState.has_rolled}
                  onClick={() => sendAction("ROLL_DICE")}
                  className="action-btn btn-primary"
                >
                  Roll Dice
                </button>
                <button
                  disabled={!canBuyCurrent}
                  onClick={() => sendAction("BUY_PROPERTY")}
                  className="action-btn btn-buy"
                >
                  {canBuyCurrent && currentTile
                    ? `Buy ${currentTile.name} ($${currentTile.price})`
                    : "Buy Property"}
                </button>
                <button
                  disabled={!isMyTurn}
                  onClick={() => sendAction("END_TURN")}
                  className={`action-btn ${
                    isMyTurn && gameState.has_rolled
                      ? "btn-primary"
                      : "btn-secondary"
                  }`}
                >
                  End Turn
                </button>
              </div>
            </>
          )}
        </aside>

        {/* Right Stage: Full 40-Tile 13x13 Board */}
        <section className="board-stage">
          {gameState && (
            <div className="board-wrapper">
              <div className="board-frame-shadow" aria-hidden="true" />

              {/* Center 9x9 Arena: Watermark + Activity Log + Dice */}
              <div className="board-center">
                <div className="center-watermark">MONOPOLY</div>
                <div className="center-header">
                  <span className="center-title">Activity Log</span>
                  <div className="dice-inline">
                    <DieFace value={gameState.dice1} />
                    <DieFace value={gameState.dice2} />
                    {gameState.dice1 + gameState.dice2 > 0 && (
                      <span className="dice-total-chip">
                        {gameState.dice1 + gameState.dice2}
                      </span>
                    )}
                  </div>
                </div>
                <div className="activity-feed" ref={feedRef}>
                  {activityLog.map((entry) => (
                    <div
                      key={entry.id}
                      className={`activity-item ${
                        entry.isError ? "activity-error" : ""
                      }`}
                    >
                      <span
                        className="activity-dot"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span>{entry.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 40 Perimeter Tiles + External Price/Color Strips */}
              {gameState.board.map((tile) => {
                const placement = getTilePlacement(tile.id);
                const playersOnTile = players.filter(
                  (p) => p.position === tile.id
                );
                const ownerColor = tile.owner
                  ? playerColorMap.get(tile.owner) ?? "#334155"
                  : undefined;
                const kind = tile.kind ?? "";
                const label = tile.short || tile.name;
                const stripBg = tile.color || "#6B7280";
                const stripFg = getStripTextColor(stripBg);

                return (
                  <div key={tile.id} style={{ display: "contents" }}>
                    {/* External Color + Price Strip */}
                    {tile.price > 0 && placement.stripArea && (
                      <div
                        className={`ext-strip ${placement.stripClass ?? ""}`}
                        style={{
                          gridArea: placement.stripArea,
                          backgroundColor: stripBg,
                          color: stripFg,
                        }}
                        title={`${tile.name} — $${tile.price}`}
                      >
                        <span>${tile.price}</span>
                      </div>
                    )}

                    {/* Inner 1:1 Square Paper Tile */}
                    <div
                      className={`tile ${tile.owner ? "tile-owned" : ""} ${
                        kind === "jail" ? "tile-jail" : ""
                      } ${playersOnTile.length > 0 ? "tile-has-tokens" : ""}`}
                      title={tile.name}
                      style={{
                        gridArea: placement.tileArea,
                        ["--owner-color" as string]: ownerColor ?? "transparent",
                      }}
                    >
                      {kind === "go" ? (
                        <div className="corner-go">
                          <span>GO</span>
                          <small>+$200</small>
                        </div>
                      ) : kind === "jail" ? (
                        <span className="corner-badge">JAIL</span>
                      ) : kind === "parking" ? (
                        <>
                          <span className="tile-icon">🅿️</span>
                          <span className="tile-label">Free</span>
                        </>
                      ) : kind === "gotojail" ? (
                        <>
                          <span className="tile-icon">🚔</span>
                          <span className="tile-label">Go Jail</span>
                        </>
                      ) : kind === "chance" ? (
                        <span className="tile-chance">?</span>
                      ) : kind === "chest" ? (
                        <span className="tile-icon">🧰</span>
                      ) : kind === "railroad" ? (
                        <>
                          <span className="tile-icon">🚂</span>
                          <span className="tile-label">{label}</span>
                        </>
                      ) : kind === "utility" ? (
                        <>
                          <span className="tile-icon">
                            {tile.name.toLowerCase().includes("electric")
                              ? "⚡"
                              : "💧"}
                          </span>
                          <span className="tile-label">{label}</span>
                        </>
                      ) : kind === "tax" ? (
                        <>
                          <span className="tile-label">
                            {tile.name.includes("Luxury") ? "Luxury" : "Income"}
                          </span>
                          <span className="tile-tax-amount">
                            {tile.name.includes("Luxury") ? "$100" : "$200"}
                          </span>
                        </>
                      ) : (
                        <span className="tile-label">{label}</span>
                      )}

                      {playersOnTile.length > 0 && (
                        <div className="tile-tokens">
                          {playersOnTile.map((p) => {
                            const c = playerColorMap.get(p.id) ?? "#475569";
                            return (
                              <span
                                key={p.id}
                                title={p.name}
                                className={`bullseye-token bullseye-token-board ${
                                  activePlayer?.id === p.id
                                    ? "bullseye-token-active"
                                    : ""
                                }`}
                                style={{ ["--tok" as string]: c }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
