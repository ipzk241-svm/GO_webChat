package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"chat/database"
	"chat/models"

	"github.com/golang-jwt/jwt/v5"
)

func getUserIDFromToken(r *http.Request) (uint, error) {
	authHeader := r.Header.Get("Authorization")
	tokenString := strings.TrimPrefix(authHeader, "Bearer ")
	claims := &jwt.RegisteredClaims{}
	_, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		return jwtKey, nil
	})
	if err != nil {
		return 0, err
	}
	id, _ := strconv.Atoi(claims.ID)
	return uint(id), nil
}

type RoomResponse struct {
	ID           uint   `json:"id"`
	Name         string `json:"name"`
	Description  string `json:"description"`
	IsJoined     bool   `json:"is_joined"`
	RequiresPass bool   `json:"requires_pass"`
}

func GetRooms(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserIDFromToken(r)
	if err != nil {
		http.Error(w, "Не авторизовано", http.StatusUnauthorized)
		return
	}

	var allRooms []models.Room
	database.DB.Find(&allRooms)

	var userParts []models.RoomParticipant
	database.DB.Where("user_id = ?", userID).Find(&userParts)

	joinedMap := make(map[uint]bool)
	for _, p := range userParts {
		joinedMap[p.RoomID] = true
	}

	var res []RoomResponse
	for _, room := range allRooms {
		res = append(res, RoomResponse{
			ID:           room.ID,
			Name:         room.Name,
			Description:  room.Description,
			IsJoined:     joinedMap[room.ID],
			RequiresPass: room.Passcode != "",
		})
	}

	json.NewEncoder(w).Encode(res)
}

func CreateRoom(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserIDFromToken(r)
	if err != nil {
		http.Error(w, "Не авторизовано", http.StatusUnauthorized)
		return
	}

	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		Passcode    string `json:"passcode"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	if req.Name == "" {
		http.Error(w, "Назва не може бути порожньою", http.StatusBadRequest)
		return
	}

	room := models.Room{
		Name:        req.Name,
		Description: req.Description,
		Passcode:    req.Passcode,
		CreatorID:   userID,
	}
	database.DB.Create(&room)
	database.DB.Create(&models.RoomParticipant{RoomID: room.ID, UserID: userID})

	json.NewEncoder(w).Encode(room)
}

func JoinRoom(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserIDFromToken(r)
	if err != nil {
		http.Error(w, "Не авторизовано", http.StatusUnauthorized)
		return
	}

	var req struct {
		RoomID   uint   `json:"room_id"`
		Passcode string `json:"passcode"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	var room models.Room
	if err := database.DB.First(&room, req.RoomID).Error; err != nil {
		http.Error(w, "Кімнату не знайдено", http.StatusNotFound)
		return
	}

	if room.Passcode != "" && room.Passcode != req.Passcode {
		http.Error(w, "Невірне кодове слово!", http.StatusForbidden)
		return
	}

	var existing models.RoomParticipant
	if err := database.DB.Where("room_id = ? AND user_id = ?", room.ID, userID).First(&existing).Error; err != nil {
		database.DB.Create(&models.RoomParticipant{RoomID: room.ID, UserID: userID})
	}

	w.WriteHeader(http.StatusOK)
}

func GetMessages(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserIDFromToken(r)
	if err != nil || userID == 0 {
		http.Error(w, "Не авторизовано", http.StatusUnauthorized)
		return
	}

	roomID, _ := strconv.Atoi(r.URL.Query().Get("room_id"))

	var part models.RoomParticipant
	if err := database.DB.Where("room_id = ? AND user_id = ?", roomID, userID).First(&part).Error; err != nil {
		http.Error(w, "Немає доступу до кімнати", http.StatusForbidden)
		return
	}

	var messages []models.Message
	database.DB.Preload("Sender").Where("room_id = ?", roomID).Order("created_at asc").Find(&messages)

	type msgResp struct {
		Type     string `json:"type"`
		RoomID   uint   `json:"room_id"`
		Username string `json:"username"`
		Message  string `json:"message"`
		Time     string `json:"time"`
	}

	var response []msgResp
	for _, m := range messages {
		response = append(response, msgResp{
			Type:     "chat",
			RoomID:   m.RoomID,
			Username: m.Sender.Username,
			Message:  m.Content,
			Time:     m.CreatedAt.Format("15:04"),
		})
	}

	json.NewEncoder(w).Encode(response)
}

func GetRoomInfo(w http.ResponseWriter, r *http.Request) {
	userID, err := getUserIDFromToken(r)
	if err != nil {
		http.Error(w, "Не авторизовано", http.StatusUnauthorized)
		return
	}

	roomID, _ := strconv.Atoi(r.URL.Query().Get("room_id"))

	var part models.RoomParticipant
	if err := database.DB.Where("room_id = ? AND user_id = ?", roomID, userID).First(&part).Error; err != nil {
		http.Error(w, "Немає доступу", http.StatusForbidden)
		return
	}

	var room models.Room
	database.DB.First(&room, roomID)

	var participants []models.User
	database.DB.Joins("JOIN room_participants ON room_participants.user_id = users.id").
		Where("room_participants.room_id = ?", roomID).Find(&participants)

	type PartResp struct {
		ID       uint   `json:"id"`
		Username string `json:"username"`
	}
	var pList []PartResp
	for _, p := range participants {
		pList = append(pList, PartResp{ID: p.ID, Username: p.Username})
	}

	json.NewEncoder(w).Encode(map[string]interface{}{
		"id":           room.ID,
		"name":         room.Name,
		"description":  room.Description,
		"passcode":     room.Passcode,
		"is_creator":   room.CreatorID == userID,
		"participants": pList,
	})
}

func UpdateRoom(w http.ResponseWriter, r *http.Request) {
	userID, _ := getUserIDFromToken(r)
	var req struct {
		RoomID      uint   `json:"room_id"`
		Name        string `json:"name"`
		Description string `json:"description"`
		Passcode    string `json:"passcode"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	var room models.Room
	database.DB.First(&room, req.RoomID)

	if room.CreatorID != userID {
		http.Error(w, "Тільки творець може редагувати кімнату", http.StatusForbidden)
		return
	}

	room.Name = req.Name
	room.Description = req.Description
	room.Passcode = req.Passcode
	database.DB.Save(&room)
	w.WriteHeader(http.StatusOK)
}

func DeleteRoom(w http.ResponseWriter, r *http.Request) {
	userID, _ := getUserIDFromToken(r)
	var req struct {
		RoomID uint `json:"room_id"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	var room models.Room
	database.DB.First(&room, req.RoomID)

	if room.CreatorID != userID {
		http.Error(w, "Тільки творець може видалити кімнату", http.StatusForbidden)
		return
	}

	database.DB.Unscoped().Delete(&models.Room{}, req.RoomID)
	w.WriteHeader(http.StatusOK)
}

func RemoveParticipant(w http.ResponseWriter, r *http.Request) {
	userID, _ := getUserIDFromToken(r)
	var req struct {
		RoomID uint `json:"room_id"`
		Target uint `json:"target_id"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	var room models.Room
	database.DB.First(&room, req.RoomID)

	if room.CreatorID != userID {
		http.Error(w, "Тільки творець може видаляти учасників", http.StatusForbidden)
		return
	}

	database.DB.Unscoped().Where("room_id = ? AND user_id = ?", req.RoomID, req.Target).Delete(&models.RoomParticipant{})
	w.WriteHeader(http.StatusOK)
}