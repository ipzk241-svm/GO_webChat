package main

import (
	"log"
	"net/http"

	"chat/database"
	"chat/handlers"
)

func main() {
	database.Connect()

	fs := http.FileServer(http.Dir("./static"))
	http.Handle("/static/", http.StripPrefix("/static/", fs))

	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		http.ServeFile(w, r, "templates/index.html")
	})

	http.HandleFunc("/api/register", handlers.Register)
	http.HandleFunc("/api/login", handlers.Login)
	http.HandleFunc("/api/rooms", handlers.GetRooms)           
	http.HandleFunc("/api/rooms/create", handlers.CreateRoom) 
	http.HandleFunc("/api/rooms/join", handlers.JoinRoom)
	http.HandleFunc("/api/messages", handlers.GetMessages)    
	http.HandleFunc("/api/rooms/info", handlers.GetRoomInfo) 
	http.HandleFunc("/api/rooms/update", handlers.UpdateRoom)
	http.HandleFunc("/api/rooms/delete", handlers.DeleteRoom)
	http.HandleFunc("/api/rooms/kick", handlers.RemoveParticipant)

	http.HandleFunc("/ws", handlers.HandleConnections)
	
	go handlers.ChatHub.Run()

	log.Println("Сервер запущено на http://localhost:8080")
	err := http.ListenAndServe(":8080", nil)
	if err != nil {
		log.Fatal("Помилка запуску сервера: ", err)
	}
}