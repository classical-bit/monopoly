package engine

import (
	"encoding/json"
	"errors"
	"fmt"
	"math/rand"
	"time"
)

type Player struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Position   int    `json:"position"`
	Balance    int    `json:"balance"`
	IsBankrupt bool   `json:"is_bankrupt"`
}

type Tile struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Short string `json:"short,omitempty"`
	Price int    `json:"price"`
	Color string `json:"color,omitempty"`
	Kind  string `json:"kind,omitempty"`
	Owner string `json:"owner,omitempty"`
}

type GameState struct {
	GameID      string    `json:"game_id"`
	Players     []*Player `json:"players"`
	Board       []Tile    `json:"board"`
	CurrentTurn int       `json:"current_turn"`
	HasRolled   bool      `json:"has_rolled"`
	Dice1       int       `json:"dice1"`
	Dice2       int       `json:"dice2"`
	LastMessage string    `json:"last_message"`
}

func defaultBoard() []Tile {
	return []Tile{
		// Top row: 0 (GO) -> 10 (Jail)
		{ID: 0, Name: "GO", Short: "GO", Price: 0, Kind: "go"},
		{ID: 1, Name: "Mediterranean Avenue", Short: "Medit.", Price: 60, Color: "#8B4513", Kind: "property"},
		{ID: 2, Name: "Community Chest", Short: "Chest", Price: 0, Kind: "chest"},
		{ID: 3, Name: "Baltic Avenue", Short: "Baltic", Price: 60, Color: "#8B4513", Kind: "property"},
		{ID: 4, Name: "Income Tax", Short: "Income Tax", Price: 0, Kind: "tax"},
		{ID: 5, Name: "Reading Railroad", Short: "Reading RR", Price: 200, Color: "#6B7280", Kind: "railroad"},
		{ID: 6, Name: "Oriental Avenue", Short: "Oriental", Price: 100, Color: "#87CEEB", Kind: "property"},
		{ID: 7, Name: "Chance", Short: "?", Price: 0, Kind: "chance"},
		{ID: 8, Name: "Vermont Avenue", Short: "Vermont", Price: 100, Color: "#87CEEB", Kind: "property"},
		{ID: 9, Name: "Connecticut Avenue", Short: "Connect.", Price: 120, Color: "#87CEEB", Kind: "property"},
		{ID: 10, Name: "Jail / Just Visiting", Short: "Jail", Price: 0, Kind: "jail"},

		// Right column: 11 -> 19
		{ID: 11, Name: "St. Charles Place", Short: "St. Charles", Price: 140, Color: "#FF69B4", Kind: "property"},
		{ID: 12, Name: "Electric Company", Short: "Electric", Price: 150, Color: "#A78BFA", Kind: "utility"},
		{ID: 13, Name: "States Avenue", Short: "States", Price: 140, Color: "#FF69B4", Kind: "property"},
		{ID: 14, Name: "Virginia Avenue", Short: "Virginia", Price: 160, Color: "#FF69B4", Kind: "property"},
		{ID: 15, Name: "Pennsylvania Railroad", Short: "Penn RR", Price: 200, Color: "#6B7280", Kind: "railroad"},
		{ID: 16, Name: "St. James Place", Short: "St. James", Price: 180, Color: "#FF8C00", Kind: "property"},
		{ID: 17, Name: "Community Chest", Short: "Chest", Price: 0, Kind: "chest"},
		{ID: 18, Name: "Tennessee Avenue", Short: "Tennessee", Price: 180, Color: "#FF8C00", Kind: "property"},
		{ID: 19, Name: "New York Avenue", Short: "New York", Price: 200, Color: "#FF8C00", Kind: "property"},

		// Bottom row: 20 (Free Parking) -> 30 (Go To Jail)
		{ID: 20, Name: "Free Parking", Short: "Parking", Price: 0, Kind: "parking"},
		{ID: 21, Name: "Kentucky Avenue", Short: "Kentucky", Price: 220, Color: "#DC2626", Kind: "property"},
		{ID: 22, Name: "Chance", Short: "?", Price: 0, Kind: "chance"},
		{ID: 23, Name: "Indiana Avenue", Short: "Indiana", Price: 220, Color: "#DC2626", Kind: "property"},
		{ID: 24, Name: "Illinois Avenue", Short: "Illinois", Price: 240, Color: "#DC2626", Kind: "property"},
		{ID: 25, Name: "B. & O. Railroad", Short: "B&O RR", Price: 200, Color: "#6B7280", Kind: "railroad"},
		{ID: 26, Name: "Atlantic Avenue", Short: "Atlantic", Price: 260, Color: "#EAB308", Kind: "property"},
		{ID: 27, Name: "Ventnor Avenue", Short: "Ventnor", Price: 260, Color: "#EAB308", Kind: "property"},
		{ID: 28, Name: "Water Works", Short: "Water", Price: 150, Color: "#A78BFA", Kind: "utility"},
		{ID: 29, Name: "Marvin Gardens", Short: "Marvin", Price: 280, Color: "#EAB308", Kind: "property"},
		{ID: 30, Name: "Go to Jail", Short: "Go to Jail", Price: 0, Kind: "gotojail"},

		// Left column: 31 -> 39
		{ID: 31, Name: "Pacific Avenue", Short: "Pacific", Price: 300, Color: "#16A34A", Kind: "property"},
		{ID: 32, Name: "North Carolina Avenue", Short: "N. Carolina", Price: 300, Color: "#16A34A", Kind: "property"},
		{ID: 33, Name: "Community Chest", Short: "Chest", Price: 0, Kind: "chest"},
		{ID: 34, Name: "Pennsylvania Avenue", Short: "Penn Ave", Price: 320, Color: "#16A34A", Kind: "property"},
		{ID: 35, Name: "Short Line Railroad", Short: "Short Line", Price: 200, Color: "#6B7280", Kind: "railroad"},
		{ID: 36, Name: "Chance", Short: "?", Price: 0, Kind: "chance"},
		{ID: 37, Name: "Park Place", Short: "Park Place", Price: 350, Color: "#1E40AF", Kind: "property"},
		{ID: 38, Name: "Luxury Tax", Short: "Luxury Tax", Price: 0, Kind: "tax"},
		{ID: 39, Name: "Boardwalk", Short: "Boardwalk", Price: 400, Color: "#1E40AF", Kind: "property"},
	}
}

func NewGame(gameID string, playerSpecs map[string]string) *GameState {
	rand.Seed(time.Now().UnixNano())

	players := make([]*Player, 0, len(playerSpecs))
	for id, name := range playerSpecs {
		players = append(players, &Player{
			ID:       id,
			Name:     name,
			Position: 0,
			Balance:  1500,
		})
	}

	return &GameState{
		GameID:      gameID,
		Players:     players,
		Board:       defaultBoard(),
		CurrentTurn: 0,
		LastMessage: "Game initialized. Roll the dice to start!",
	}
}

func (g *GameState) findPlayerByID(id string) *Player {
	for _, p := range g.Players {
		if p.ID == id {
			return p
		}
	}
	return nil
}

func (g *GameState) ExecuteTurn(playerID, action string) ([]byte, error) {
	activePlayer := g.Players[g.CurrentTurn]
	if activePlayer.ID != playerID {
		return nil, errors.New("Not your turn")
	}

	switch action {
	case "ROLL_DICE":
		if g.HasRolled {
			return nil, errors.New("You already rolled this turn. Buy or end your turn.")
		}
		g.Dice1 = rand.Intn(6) + 1
		g.Dice2 = rand.Intn(6) + 1
		rollTotal := g.Dice1 + g.Dice2
		g.HasRolled = true

		// Handle movement
		oldPos := activePlayer.Position
		activePlayer.Position = (activePlayer.Position + rollTotal) % len(g.Board)

		g.LastMessage = fmt.Sprintf("%s rolled %d and %d (%d)", activePlayer.Name, g.Dice1, g.Dice2, rollTotal)

		// Passed GO reward
		if activePlayer.Position < oldPos {
			activePlayer.Balance += 200
			g.LastMessage += " · Passed GO! +$200."
		}

		// Evaluate landed tile
		currentSpace := g.Board[activePlayer.Position]
		switch currentSpace.Kind {
		case "tax":
			taxAmount := 200
			if currentSpace.Name == "Luxury Tax" {
				taxAmount = 100
			}
			activePlayer.Balance -= taxAmount
			g.LastMessage += fmt.Sprintf(" · Landed on %s (-$%d).", currentSpace.Name, taxAmount)
		case "gotojail":
			activePlayer.Position = 10
			g.LastMessage += " · Sent to Jail!"
		default:
			if currentSpace.Price > 0 && currentSpace.Owner == "" {
				g.LastMessage += fmt.Sprintf(" · Landed on %s ($%d).", currentSpace.Name, currentSpace.Price)
			} else if currentSpace.Owner != "" && currentSpace.Owner != activePlayer.ID {
				owner := g.findPlayerByID(currentSpace.Owner)
				if owner != nil {
					rent := currentSpace.Price / 5
					if rent < 10 {
						rent = 10
					}
					activePlayer.Balance -= rent
					owner.Balance += rent
					g.LastMessage += fmt.Sprintf(" · Paid $%d rent to %s.", rent, owner.Name)
				}
			} else {
				g.LastMessage += fmt.Sprintf(" · Landed on %s.", currentSpace.Name)
			}
		}

	case "BUY_PROPERTY":
		currentSpace := &g.Board[activePlayer.Position]
		if currentSpace.Price > 0 && currentSpace.Owner == "" {
			if activePlayer.Balance >= currentSpace.Price {
				activePlayer.Balance -= currentSpace.Price
				currentSpace.Owner = activePlayer.ID
				g.LastMessage = fmt.Sprintf("%s bought %s for $%d.", activePlayer.Name, currentSpace.Name, currentSpace.Price)
			} else {
				g.LastMessage = "Insufficient funds to buy property."
			}
		}

	case "END_TURN":
		g.CurrentTurn = (g.CurrentTurn + 1) % len(g.Players)
		g.HasRolled = false
		g.LastMessage = fmt.Sprintf("%s's turn now.", g.Players[g.CurrentTurn].Name)
	}

	return json.Marshal(g)
}
