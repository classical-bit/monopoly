package server

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"

	"github.com/classical-bit/monopoly/src/engine"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

type ActionMessage struct {
	Action   string `json:"action"`
	PlayerID string `json:"player_id"`
}

type GameHub struct {
	mu         sync.RWMutex
	Clients    map[string][]*websocket.Conn
	GameStates map[string]*engine.GameState
}

func NewGameHub() *GameHub {
	return &GameHub{
		Clients:    make(map[string][]*websocket.Conn),
		GameStates: make(map[string]*engine.GameState),
	}
}

func (h *GameHub) HandleWS(w http.ResponseWriter, r *http.Request) {
	roomID := r.URL.Query().Get("room")
	playerID := r.URL.Query().Get("player")
	playerName := r.URL.Query().Get("name")

	if roomID == "" || playerID == "" {
		http.Error(w, "Missing connection metrics", http.StatusBadRequest)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("Failed to upgrade connection for player %s: %v", playerID, err)
		return
	}

	h.mu.Lock()

	if h.GameStates[roomID] == nil {
		specs := map[string]string{playerID: playerName}
		h.GameStates[roomID] = engine.NewGame(roomID, specs)
	} else {
		playerExist := false
		for _, p := range h.GameStates[roomID].Players {
			if p.ID == playerID {
				playerExist = true
				break
			}
		}

		if !playerExist {
			h.GameStates[roomID].Players = append(h.GameStates[roomID].Players, &engine.Player{
				ID:       playerID,
				Name:     playerName,
				Position: 0,
				Balance:  1500,
			})
		}
	}

	h.Clients[roomID] = append(h.Clients[roomID], conn)

	h.mu.Unlock()

	defer func() {
		conn.Close()
		h.mu.Lock()

		connections := h.Clients[roomID]
		for i, c := range connections {
			if c == conn {
				h.Clients[roomID] = append(connections[:i], connections[i+1:]...)
				break
			}
		}

		log.Printf("Connection closed and purged for Player: %s in Room: %s", playerID, roomID)
		h.mu.Unlock()
	}()

	// Initial State broadcast to everyone in the room so existing players see new joiners
	h.mu.Lock()
	initialState, err := json.Marshal(h.GameStates[roomID])
	if err != nil {
		h.mu.Unlock()
		log.Println("Marshal err:", err)
		return
	}
	for _, client := range h.Clients[roomID] {
		client.WriteMessage(websocket.TextMessage, initialState)
	}
	h.mu.Unlock()

	// Event loop
	for {
		_, message, err := conn.ReadMessage()
		if err != nil {
			log.Printf("Connection dropped for player %s: %v", playerID, err)
			break
		}

		var msg ActionMessage
		if err := json.Unmarshal(message, &msg); err != nil {
			log.Printf("Malformed JSON payload incoming: %v", err)
			continue
		}

		h.mu.Lock()
		game := h.GameStates[roomID]
		updatedState, err := game.ExecuteTurn(msg.PlayerID, msg.Action)
		h.mu.Unlock()

		if err != nil {
			if errPayload, mErr := json.Marshal(map[string]string{"error": err.Error()}); mErr == nil {
				h.mu.Lock()
				conn.WriteMessage(websocket.TextMessage, errPayload)
				h.mu.Unlock()
			}
			continue
		}
		h.Broadcast(roomID, updatedState)
	}
}

func (h *GameHub) Broadcast(roomID string, payload []byte) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, client := range h.Clients[roomID] {
		client.WriteMessage(websocket.TextMessage, payload)
	}
}
