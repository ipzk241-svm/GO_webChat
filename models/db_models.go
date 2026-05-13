package models

import "gorm.io/gorm"

type User struct {
	gorm.Model
	Email    string `gorm:"uniqueIndex;not null"` 
	Username string `gorm:"uniqueIndex;not null"` 
	Password string `gorm:"not null"`             
}

type Room struct {
	gorm.Model
	Name        string
	Description string 
	Passcode    string 
	CreatorID   uint
	Creator     User   `gorm:"foreignKey:CreatorID"`
	IsPrivate   bool   `gorm:"default:false"`
}

type RoomParticipant struct {
	RoomID uint `gorm:"primaryKey;autoIncrement:false"`
	UserID uint `gorm:"primaryKey;autoIncrement:false"`
	Room   Room `gorm:"foreignKey:RoomID;constraint:OnDelete:CASCADE;"`
	User   User `gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE;"`
}

type Message struct {
	gorm.Model
	RoomID   uint   `gorm:"not null"`
	SenderID uint   `gorm:"not null"`
	Content  string `gorm:"not null"`
	Room     Room   `gorm:"foreignKey:RoomID;constraint:OnDelete:CASCADE;"`
	Sender   User   `gorm:"foreignKey:SenderID;constraint:OnDelete:CASCADE;"`
}