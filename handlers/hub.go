package handlers

import (
	"sync"
	"time"
)

type RoomMessage struct {
	Type     string   `json:"type"`               
	RoomID   uint     `json:"room_id,omitempty"`
	Username string   `json:"username,omitempty"`
	Message  string   `json:"message,omitempty"`
	Time     string   `json:"time,omitempty"`
	Users    []string `json:"users,omitempty"`    
}

type ClientInfo struct {
	Client  *Client
	RoomIDs []uint 
}

type Hub struct {
	Rooms map[uint]map[*Client]bool

	Broadcast chan *RoomMessage

	Register   chan *ClientInfo
	Unregister chan *ClientInfo

	mu sync.RWMutex
}

var ChatHub = &Hub{
	Rooms:      make(map[uint]map[*Client]bool),
	Broadcast:  make(chan *RoomMessage),
	Register:   make(chan *ClientInfo),
	Unregister: make(chan *ClientInfo),
}

func (h *Hub) Run() {
	for {
		select {
		case info := <-h.Register:
			h.mu.Lock()
			for _, roomID := range info.RoomIDs {
				if h.Rooms[roomID] == nil {
					h.Rooms[roomID] = make(map[*Client]bool)
				}
				h.Rooms[roomID][info.Client] = true

				var users []string
				for c := range h.Rooms[roomID] {
					users = append(users, c.Username)
				}

				sysMsg := &RoomMessage{Type: "system", RoomID: roomID, Message: info.Client.Username + " приєднався", Time: time.Now().Format("15:04")}
				usersMsg := &RoomMessage{Type: "users", RoomID: roomID, Users: users}

				for c := range h.Rooms[roomID] {
					c.Send <- sysMsg
					c.Send <- usersMsg
				}
			}
			h.mu.Unlock()

		case info := <-h.Unregister:
			h.mu.Lock()
			for _, roomID := range info.RoomIDs {
				if clients, ok := h.Rooms[roomID]; ok {
					delete(clients, info.Client)

					if len(clients) > 0 {
						var users []string
						for c := range clients {
							users = append(users, c.Username)
						}
						sysMsg := &RoomMessage{Type: "system", RoomID: roomID, Message: info.Client.Username + " покинув чат", Time: time.Now().Format("15:04")}
						usersMsg := &RoomMessage{Type: "users", RoomID: roomID, Users: users}
						
						for c := range clients {
							c.Send <- sysMsg
							c.Send <- usersMsg
						}
					} else {
						delete(h.Rooms, roomID)
					}
				}
			}
			close(info.Client.Send)
			h.mu.Unlock()

		case msg := <-h.Broadcast:
			h.mu.RLock()
			if clients, ok := h.Rooms[msg.RoomID]; ok {
				for client := range clients {
					select {
					case client.Send <- msg:
					default:
						close(client.Send)
						delete(h.Rooms[msg.RoomID], client)
					}
				}
			}
			h.mu.RUnlock()
		}
	}
}