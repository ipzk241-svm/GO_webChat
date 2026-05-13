package database

import (
	"fmt"
	"log"

	"chat/models" 

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

func Connect() {
	dsn := "host=localhost user=postgres password=postgres dbname=realtime_chat port=5432 sslmode=disable TimeZone=Europe/Kyiv"
	
	var err error
	DB, err = gorm.Open(postgres.Open(dsn), &gorm.Config{})
	if err != nil {
		log.Fatal("Помилка підключення до бази даних: ", err)
	}

	fmt.Println("✅ Успішне підключення до бази даних!")

	err = DB.AutoMigrate(
		&models.User{},
		&models.Room{},
		&models.RoomParticipant{},
		&models.Message{},
	)
	
	if err != nil {
		log.Fatal("Помилка міграції таблиць: ", err)
	}

	fmt.Println("✅ Таблиці успішно створені/оновлені!")
}