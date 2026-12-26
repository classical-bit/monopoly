export interface DemoPlayer {
  id: string;
  name: string;
  position: number;
  balance: number;
}

export interface DemoTile {
  id: number;
  name: string;
  short?: string;
  price: number;
  color?: string;
  kind?: string;
  owner?: string;
}

export interface DemoGameState {
  game_id: string;
  players: DemoPlayer[];
  board: DemoTile[];
  current_turn: number;
  has_rolled: boolean;
  dice1: number;
  dice2: number;
  last_message: string;
}

export const DEMO_PLAYER_ID = "demo_you";

const DEMO_BOARD: DemoTile[] = [
  { id: 0, name: "GO", short: "GO", price: 0, kind: "go" },
  { id: 1, name: "Mediterranean Avenue", short: "Medit.", price: 60, color: "#8B4513", kind: "property" },
  { id: 2, name: "Community Chest", short: "Chest", price: 0, kind: "chest" },
  { id: 3, name: "Baltic Avenue", short: "Baltic", price: 60, color: "#8B4513", kind: "property" },
  { id: 4, name: "Income Tax", short: "Income Tax", price: 0, kind: "tax" },
  { id: 5, name: "Reading Railroad", short: "Reading RR", price: 200, color: "#6B7280", kind: "railroad" },
  { id: 6, name: "Oriental Avenue", short: "Oriental", price: 100, color: "#87CEEB", kind: "property" },
  { id: 7, name: "Chance", short: "?", price: 0, kind: "chance" },
  { id: 8, name: "Vermont Avenue", short: "Vermont", price: 100, color: "#87CEEB", kind: "property" },
  { id: 9, name: "Connecticut Avenue", short: "Connect.", price: 120, color: "#87CEEB", kind: "property" },
  { id: 10, name: "Jail / Just Visiting", short: "Jail", price: 0, kind: "jail" },
  { id: 11, name: "St. Charles Place", short: "St. Charles", price: 140, color: "#FF69B4", kind: "property" },
  { id: 12, name: "Electric Company", short: "Electric", price: 150, color: "#A78BFA", kind: "utility" },
  { id: 13, name: "States Avenue", short: "States", price: 140, color: "#FF69B4", kind: "property" },
  { id: 14, name: "Virginia Avenue", short: "Virginia", price: 160, color: "#FF69B4", kind: "property" },
  { id: 15, name: "Pennsylvania Railroad", short: "Penn RR", price: 200, color: "#6B7280", kind: "railroad" },
  { id: 16, name: "St. James Place", short: "St. James", price: 180, color: "#FF8C00", kind: "property" },
  { id: 17, name: "Community Chest", short: "Chest", price: 0, kind: "chest" },
  { id: 18, name: "Tennessee Avenue", short: "Tennessee", price: 180, color: "#FF8C00", kind: "property" },
  { id: 19, name: "New York Avenue", short: "New York", price: 200, color: "#FF8C00", kind: "property" },
  { id: 20, name: "Free Parking", short: "Parking", price: 0, kind: "parking" },
  { id: 21, name: "Kentucky Avenue", short: "Kentucky", price: 220, color: "#DC2626", kind: "property" },
  { id: 22, name: "Chance", short: "?", price: 0, kind: "chance" },
  { id: 23, name: "Indiana Avenue", short: "Indiana", price: 220, color: "#DC2626", kind: "property" },
  { id: 24, name: "Illinois Avenue", short: "Illinois", price: 240, color: "#DC2626", kind: "property" },
  { id: 25, name: "B. & O. Railroad", short: "B&O RR", price: 200, color: "#6B7280", kind: "railroad" },
  { id: 26, name: "Atlantic Avenue", short: "Atlantic", price: 260, color: "#EAB308", kind: "property" },
  { id: 27, name: "Ventnor Avenue", short: "Ventnor", price: 260, color: "#EAB308", kind: "property" },
  { id: 28, name: "Water Works", short: "Water", price: 150, color: "#A78BFA", kind: "utility" },
  { id: 29, name: "Marvin Gardens", short: "Marvin", price: 280, color: "#EAB308", kind: "property" },
  { id: 30, name: "Go to Jail", short: "Go to Jail", price: 0, kind: "gotojail" },
  { id: 31, name: "Pacific Avenue", short: "Pacific", price: 300, color: "#16A34A", kind: "property" },
  { id: 32, name: "North Carolina Avenue", short: "N. Carolina", price: 300, color: "#16A34A", kind: "property" },
  { id: 33, name: "Community Chest", short: "Chest", price: 0, kind: "chest" },
  { id: 34, name: "Pennsylvania Avenue", short: "Penn Ave", price: 320, color: "#16A34A", kind: "property" },
  { id: 35, name: "Short Line Railroad", short: "Short Line", price: 200, color: "#6B7280", kind: "railroad" },
  { id: 36, name: "Chance", short: "?", price: 0, kind: "chance" },
  { id: 37, name: "Park Place", short: "Park Place", price: 350, color: "#1E40AF", kind: "property" },
  { id: 38, name: "Luxury Tax", short: "Luxury Tax", price: 0, kind: "tax" },
  { id: 39, name: "Boardwalk", short: "Boardwalk", price: 400, color: "#1E40AF", kind: "property" },
];

export function createDemoGame(playerName: string): DemoGameState {
  const cleanName = playerName.trim() || "You";
  return {
    game_id: "solo-demo",
    players: [
      { id: DEMO_PLAYER_ID, name: cleanName, position: 0, balance: 1500 },
      { id: "bot_maya", name: "Maya", position: 0, balance: 1500 },
      { id: "bot_alex", name: "Alex", position: 0, balance: 1500 },
    ],
    board: DEMO_BOARD.map((t) => ({ ...t })),
    current_turn: 0,
    has_rolled: false,
    dice1: 0,
    dice2: 0,
    last_message: `Demo ready! ${cleanName}, roll the dice to start.`,
  };
}

export function stepDemoGame(
  state: DemoGameState,
  playerId: string,
  action: string
): DemoGameState {
  const next: DemoGameState = {
    ...state,
    players: state.players.map((p) => ({ ...p })),
    board: state.board.map((t) => ({ ...t })),
  };
  const active = next.players[next.current_turn];
  if (!active || active.id !== playerId) return state;

  if (action === "ROLL_DICE") {
    if (next.has_rolled) return state;
    next.dice1 = Math.floor(Math.random() * 6) + 1;
    next.dice2 = Math.floor(Math.random() * 6) + 1;
    const total = next.dice1 + next.dice2;
    next.has_rolled = true;

    const oldPos = active.position;
    active.position = (active.position + total) % next.board.length;

    let msg = `${active.name} rolled ${next.dice1} and ${next.dice2} (${total})`;
    if (active.position < oldPos) {
      active.balance += 200;
      msg += " · Passed GO! +$200.";
    }

    const tile = next.board[active.position];
    if (tile.kind === "tax") {
      const tax = tile.name === "Luxury Tax" ? 100 : 200;
      active.balance -= tax;
      msg += ` · Landed on ${tile.name} (-$${tax}).`;
    } else if (tile.kind === "gotojail") {
      active.position = 10;
      msg += " · Sent to Jail!";
    } else if (tile.price > 0 && !tile.owner) {
      msg += ` · Landed on ${tile.name} ($${tile.price}).`;
    } else if (tile.owner && tile.owner !== active.id) {
      const owner = next.players.find((p) => p.id === tile.owner);
      if (owner) {
        const rent = Math.max(10, Math.floor(tile.price / 5));
        active.balance -= rent;
        owner.balance += rent;
        msg += ` · Paid $${rent} rent to ${owner.name}.`;
      }
    } else {
      msg += ` · Landed on ${tile.name}.`;
    }
    next.last_message = msg;
    return next;
  }

  if (action === "BUY_PROPERTY") {
    const tile = next.board[active.position];
    if (tile && tile.price > 0 && !tile.owner && active.balance >= tile.price) {
      active.balance -= tile.price;
      tile.owner = active.id;
      next.last_message = `${active.name} bought ${tile.name} for $${tile.price}.`;
    }
    return next;
  }

  if (action === "END_TURN") {
    next.current_turn = (next.current_turn + 1) % next.players.length;
    next.has_rolled = false;
    next.last_message = `${next.players[next.current_turn].name}'s turn now.`;
    return next;
  }

  return state;
}
