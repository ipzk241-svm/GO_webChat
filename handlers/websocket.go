package handlers

import (
	"log"
	"net/http"
	"strconv"
	"time"

	"chat/database"
	"chat/models"

	"github.com/golang-jwt/jwt/v5"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

type Client struct {
	Conn     *websocket.Conn
	Send     chan *RoomMessage 
	UserID   uint
	Username string
}

func HandleConnections(w http.ResponseWriter, r *http.Request) {
	tokenString := r.URL.Query().Get("token")
	if tokenString == "" {
		http.Error(w, "Не авторизовано", http.StatusUnauthorized)
		return
	}

	claims := &jwt.RegisteredClaims{}
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		return jwtKey, nil
	})

	if err != nil || !token.Valid {
		http.Error(w, "Недійсний токен", http.StatusUnauthorized)
		return
	}

	userID, _ := strconv.Atoi(claims.ID)
	username := claims.Subject

	ws, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("Помилка підключення:", err)
		return
	}

	client := &Client{
		Conn:     ws,
		Send:     make(chan *RoomMessage, 256),
		UserID:   uint(userID),
		Username: username,
	}

	var participants []models.RoomParticipant
	database.DB.Where("user_id = ?", userID).Find(&participants)

	var roomIDs []uint
	for _, p := range participants {
		roomIDs = append(roomIDs, p.RoomID)
	}

	clientInfo := &ClientInfo{Client: client, RoomIDs: roomIDs}
	ChatHub.Register <- clientInfo

	go client.writePump()
	go client.readPump(clientInfo)
}

func (c *Client) readPump(info *ClientInfo) {
	defer func() {
		ChatHub.Unregister <- info
		c.Conn.Close()
	}()

	for {
		var msg RoomMessage
		err := c.Conn.ReadJSON(&msg)
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("Помилка читання: %v", err)
			}
			break
		}

		msg.Type = "chat"

		msg.Username = c.Username
		msg.Time = time.Now().Format("15:04")

		database.DB.Create(&models.Message{
			RoomID:   msg.RoomID,
			SenderID: c.UserID,
			Content:  msg.Message,
		})

		ChatHub.Broadcast <- &msg
	}
}

func (c *Client) writePump() {
	defer c.Conn.Close()

	for {
		msg, ok := <-c.Send
		if !ok {
			c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
			return
		}

		c.Conn.WriteJSON(msg)
	}
}