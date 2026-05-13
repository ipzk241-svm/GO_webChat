# Realtime Web Chat (Go + WebSockets)

A robust, real-time messaging web application built with Go, WebSockets, and PostgreSQL. It features a modern dark-themed UI, user authentication, room management, and persistent chat history.

## 🚀 Features

- **User Authentication**: Secure registration and login using `bcrypt` for password hashing and `JWT` (JSON Web Tokens) for session management.
- **Real-time Communication**: Low-latency message delivery powered by `Gorilla WebSocket` with a custom Hub architecture for concurrency safety.
- **Room Management**:
  - Dashboard with available rooms.
  - Create public or passcode-protected (private) rooms.
  - Persisted chat history for every room.
- **Creator Privileges**: Room creators can edit room details, kick participants, or permanently delete the room.
- **Live Participant Tracking**: See who is currently online in a specific room with a dynamic, searchable participant list.
- **Responsive UI**: Vanilla HTML/CSS/JS frontend with a sleek dark mode, modal windows, and a responsive grid layout.

## 🛠️ Tech Stack

**Backend:**

- [Go (Golang)](https://go.dev/)
- [Gorilla WebSocket](https://github.com/gorilla/websocket) - For real-time bidirectional communication.
- [GORM](https://gorm.io/) - ORM library for database interactions.
- [PostgreSQL](https://www.postgresql.org/) - Relational database for persistent storage.
- [golang-jwt](https://github.com/golang-jwt/jwt) - For generating and verifying access tokens.
- [bcrypt](https://pkg.go.dev/golang.org/x/crypto/bcrypt) - For secure password hashing.

**Frontend:**

- HTML5, CSS3 (Flexbox/Grid, Custom Variables)
- Vanilla JavaScript (Fetch API, WebSocket API)

## 📂 Project Structure

\`\`\`text
.
├── database/
│ └── db.go # Database connection and GORM auto-migrations
├── handlers/
│ ├── auth.go # Login & Registration REST API
│ ├── hub.go # WebSocket Hub (managing clients and rooms)
│ ├── rooms.go # Room management REST API
│ └── websocket.go # WebSocket connection upgrader and pump logic
├── models/
│ ├── db_models.go # GORM structures (User, Room, Message, etc.)
│ └── message.go # WebSocket JSON message structures
├── static/
│ ├── app.js # Client-side logic (WS connection, DOM manipulation)
│ └── style.css # UI styling
├── templates/
│ └── index.html # Main single-page application layout
├── main.go # Application entry point and router
├── go.mod # Go module dependencies
└── .gitignore # Ignored files
\`\`\`

## ⚙️ Prerequisites

- **Go** (v1.18 or higher)
- **PostgreSQL** (Running locally or remotely)

## 💻 Installation & Setup

1. **Clone the repository:**
   \`\`\`bash
   git clone <your-repository-url>
   cd realtime-chat
   \`\`\`

2. **Database Setup:**
   Open your PostgreSQL terminal (or pgAdmin) and create a database:
   \`\`\`sql
   CREATE DATABASE realtime_chat;
   \`\`\`

3. **Configure Database Connection:**
   Open `database/db.go` and update the `dsn` string with your PostgreSQL credentials (user, password, port):
   \`\`\`go
   dsn := "host=localhost user=postgres password=YOUR_PASSWORD dbname=realtime_chat port=5432 sslmode=disable TimeZone=Europe/Kyiv"
   \`\`\`

4. **Install Dependencies:**
   \`\`\`bash
   go mod tidy
   \`\`\`

5. **Run the Application:**
   \`\`\`bash
   go run main.go
   \`\`\`
   _The server will start on `http://localhost:8080`. GORM will automatically create the required database tables on the first run._

## 🔌 API Endpoints Reference

**Authentication:**

- `POST /api/register` - Register a new user.
- `POST /api/login` - Authenticate and receive a JWT.

**Rooms:**

- `GET /api/rooms` - Get a list of all rooms.
- `POST /api/rooms/create` - Create a new room.
- `POST /api/rooms/join` - Join a room (validates passcode if required).
- `GET /api/messages?room_id={id}` - Fetch chat history for a room.

**Room Management (Creator Only):**

- `GET /api/rooms/info?room_id={id}` - Get detailed room data and participant list.
- `POST /api/rooms/update` - Update room name, description, or passcode.
- `POST /api/rooms/delete` - Permanently delete a room.
- `POST /api/rooms/kick` - Remove a participant from the room.

**WebSocket:**

- `ws://localhost:8080/ws?token={JWT}` - Establish a real-time connection.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the issues page.
