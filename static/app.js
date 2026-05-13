let ws;
let username = "";
let isLoginMode = true;
let currentRoomId = null;
let isManualClose = false;
let currentOnlineUsers = [];

const roomParticipants = {};

const createRoomModal = document.getElementById("create-room-modal");
const joinRoomModal = document.getElementById("join-room-modal");
let pendingJoinRoomId = null;

const authScreen = document.getElementById("auth-screen");
const dashboardScreen = document.getElementById("dashboard-screen");
const chatScreen = document.getElementById("chat-screen");

const authTitle = document.getElementById("auth-title");
const emailInput = document.getElementById("email-input");
const usernameInput = document.getElementById("username-input");
const passwordInput = document.getElementById("password-input");
const authError = document.getElementById("auth-error");
const authBtn = document.getElementById("auth-btn");
const authSwitchText = document.getElementById("auth-switch-text");
const authSwitchLink = document.getElementById("auth-switch-link");

const roomCardsContainer = document.getElementById("room-cards");
const createRoomBtn = document.getElementById("create-room-btn");

const currentRoomTitle = document.getElementById("current-room-title");
const backToRoomsBtn = document.getElementById("back-to-rooms-btn");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const chatMessages = document.getElementById("chat-messages");

const onlineHeader = document.getElementById("online-header");
const onlineContainer = document.getElementById("online-container");
const onlineToggleIcon = document.getElementById("online-toggle-icon");
const userSearchInput = document.getElementById("user-search-input");
const usersList = document.getElementById("users-list");
const userCount = document.getElementById("user-count");

const logoutBtn = document.getElementById("logout-btn");
const currentUsernameDisplay = document.getElementById(
  "current-username-display",
);

window.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("jwt_token");
  if (token) {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      username = payload.sub;
      showDashboard();
      connectWebSocket();
    } catch (e) {
      localStorage.removeItem("jwt_token");
    }
  }
});

function showAuth() {
  authScreen.classList.remove("hidden");
  dashboardScreen.classList.add("hidden");
  chatScreen.classList.add("hidden");
}

function showDashboard() {
  authScreen.classList.add("hidden");
  chatScreen.classList.add("hidden");
  dashboardScreen.classList.remove("hidden");
  currentRoomId = null;

  if (currentUsernameDisplay) currentUsernameDisplay.textContent = username;

  fetchRooms();
}

async function showChatView(roomId, roomName) {
  currentRoomId = parseInt(roomId);
  currentRoomTitle.textContent = roomName;

  dashboardScreen.classList.add("hidden");
  chatScreen.classList.remove("hidden");

  fetchMessages(currentRoomId);
  updateUsersList(roomParticipants[currentRoomId] || []);

  const token = localStorage.getItem("jwt_token");
  const res = await fetch(`/api/rooms/info?room_id=${roomId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (res.ok) {
    window.currentRoomInfo = await res.json();

    if (window.currentRoomInfo.passcode) {
      document.getElementById("passcode-display").textContent =
        window.currentRoomInfo.passcode;
      document
        .getElementById("current-room-passcode")
        .classList.remove("hidden");
    } else {
      document.getElementById("current-room-passcode").classList.add("hidden");
    }

    if (window.currentRoomInfo.is_creator) {
      document.getElementById("room-settings-btn").classList.remove("hidden");
    } else {
      document.getElementById("room-settings-btn").classList.add("hidden");
    }
  }
}

authSwitchLink.addEventListener("click", (e) => {
  e.preventDefault();
  isLoginMode = !isLoginMode;
  authError.classList.add("hidden");
  if (isLoginMode) {
    authTitle.textContent = "Вхід у чат";
    usernameInput.classList.add("hidden");
    authBtn.textContent = "Увійти";
    authSwitchText.textContent = "Ще немає акаунта?";
    authSwitchLink.textContent = "Зареєструватися";
  } else {
    authTitle.textContent = "Реєстрація";
    usernameInput.classList.remove("hidden");
    authBtn.textContent = "Зареєструватися";
    authSwitchText.textContent = "Вже є акаунт?";
    authSwitchLink.textContent = "Увійти";
  }
});

authBtn.addEventListener("click", async () => {
  const email = emailInput.value.trim();
  const password = passwordInput.value.trim();
  const user = usernameInput.value.trim();

  if (!email || !password || (!isLoginMode && !user))
    return showError("Заповніть усі поля!");

  const url = isLoginMode ? "/api/login" : "/api/register";
  const body = { email, password };
  if (!isLoginMode) body.username = user;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok)
      return showError((await response.text()) || "Помилка сервера");

    if (isLoginMode) {
      const data = await response.json();
      localStorage.setItem("jwt_token", data.token);
      username = JSON.parse(atob(data.token.split(".")[1])).sub;

      showDashboard();
      connectWebSocket();
    } else {
      alert("Реєстрація успішна! Тепер увійдіть.");
      authSwitchLink.click();
      passwordInput.value = "";
    }
  } catch (err) {
    showError("Не вдалося підключитися до сервера.");
  }
});

function showError(msg) {
  authError.textContent = msg;
  authError.classList.remove("hidden");
}

async function fetchRooms() {
  const token = localStorage.getItem("jwt_token");
  const res = await fetch("/api/rooms", {
    headers: { Authorization: `Bearer ${token}` },
  });
  const rooms = await res.json();

  roomCardsContainer.innerHTML = "";
  rooms.forEach((room) => {
    const card = document.createElement("div");
    card.classList.add("room-card");

    let statusHtml = room.is_joined
      ? `<span style="color: #4ade80;">Вже приєднано ➔</span>`
      : room.requires_pass
        ? `<span style="color: #f87171;">🔒 Потрібен пароль</span>`
        : `<span style="color: #60a5fa;">Відкрита кімната ➔</span>`;

    card.innerHTML = `
            <div>
                <h3>${escapeHTML(room.name)}</h3>
                <div class="room-desc">${escapeHTML(room.description || "Без опису")}</div>
            </div>
            <div style="margin-top: 15px; font-size: 0.9rem;">${statusHtml}</div>
        `;

    card.addEventListener("click", () => {
      if (room.is_joined) {
        showChatView(room.id, room.name);
      } else if (room.requires_pass) {
        pendingJoinRoomId = room.id;
        document.getElementById("join-room-name-display").textContent =
          room.name;
        document.getElementById("join-error").classList.add("hidden");
        document.getElementById("join-room-pass").value = "";
        joinRoomModal.classList.remove("hidden");
      } else {
        joinRoomRequest(room.id, "", room.name);
      }
    });
    roomCardsContainer.appendChild(card);
  });
}

async function joinRoomRequest(roomId, passcode, roomName) {
  const token = localStorage.getItem("jwt_token");
  const res = await fetch("/api/rooms/join", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ room_id: roomId, passcode: passcode }),
  });

  if (res.ok) {
    joinRoomModal.classList.add("hidden");
    if (ws) {
      isManualClose = true;
      ws.close();
      connectWebSocket();
      showChatView(roomId, roomName || "Кімната");
    } else {
      const errText = await res.text();
      document.getElementById("join-error").textContent = errText;
      document.getElementById("join-error").classList.remove("hidden");
    }
  }

  backToRoomsBtn.addEventListener("click", () => {
    if (ws) {
      isManualClose = true;
      ws.close();
    }
    showDashboard();
  });

  createRoomBtn.addEventListener("click", () => {
    document.getElementById("new-room-name").value = "";
    document.getElementById("new-room-desc").value = "";
    document.getElementById("new-room-pass").value = "";
    createRoomModal.classList.remove("hidden");
  });

  document
    .getElementById("cancel-create-btn")
    .addEventListener("click", () => createRoomModal.classList.add("hidden"));
  document
    .getElementById("cancel-join-btn")
    .addEventListener("click", () => joinRoomModal.classList.add("hidden"));

  document
    .getElementById("confirm-create-btn")
    .addEventListener("click", async () => {
      const name = document.getElementById("new-room-name").value.trim();
      const desc = document.getElementById("new-room-desc").value.trim();
      const pass = document.getElementById("new-room-pass").value.trim();

      if (!name) return alert("Введіть назву кімнати!");

      const token = localStorage.getItem("jwt_token");
      const res = await fetch("/api/rooms/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: name, description: desc, passcode: pass }),
      });

      if (res.ok) {
        createRoomModal.classList.add("hidden");
        if (ws) {
          isManualClose = true;
          ws.close();
        }
        fetchRooms();
        connectWebSocket();
      }
    });

  document.getElementById("confirm-join-btn").addEventListener("click", () => {
    const pass = document.getElementById("join-room-pass").value.trim();
    joinRoomRequest(
      pendingJoinRoomId,
      pass,
      document.getElementById("join-room-name-display").textContent,
    );
  });

  async function fetchMessages(roomId) {
    const token = localStorage.getItem("jwt_token");
    const res = await fetch(`/api/messages?room_id=${roomId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const messages = (await res.json()) || [];

    chatMessages.innerHTML = "";
    messages.forEach((msg) => addChatMessage(msg));
  }

  onlineHeader.addEventListener("click", () => {
    onlineContainer.classList.toggle("hidden");
    onlineToggleIcon.classList.toggle("collapsed");
  });

  userSearchInput.addEventListener("input", renderUsersList);

  function updateUsersList(users) {
    currentOnlineUsers = users;
    userCount.textContent = users.length;
    renderUsersList();
  }

  function renderUsersList() {
    usersList.innerHTML = "";
    const searchTerm = userSearchInput.value.toLowerCase().trim();
    const filteredUsers = currentOnlineUsers.filter((user) =>
      user.toLowerCase().includes(searchTerm),
    );

    filteredUsers.forEach((user) => {
      const li = document.createElement("li");
      li.textContent = user;
      usersList.appendChild(li);
    });
  }

  function connectWebSocket() {
    const token = localStorage.getItem("jwt_token");
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    ws = new WebSocket(
      `${protocol}://${window.location.host}/ws?token=${token}`,
    );

    ws.onopen = () => {
      isManualClose = false;
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === "users" && msg.room_id) {
        roomParticipants[msg.room_id] = msg.users || [];
      }

      if (
        currentRoomId === null ||
        (msg.room_id && parseInt(msg.room_id) !== currentRoomId)
      )
        return;

      if (msg.type === "users") {
        updateUsersList(msg.users || []);
      } else if (msg.type === "system") {
        addSystemMessage(msg.message, msg.time);
      } else if (msg.type === "chat") {
        addChatMessage(msg);
      }
    };

    ws.onclose = () => {
      if (!isManualClose) {
        localStorage.removeItem("jwt_token");
        location.reload();
      }
    };
  }

  function sendMessage() {
    const text = messageInput.value.trim();
    if (!text || text.length === 0) return;
    if (text.length > 500) return alert("Повідомлення занадто довге!");

    ws.send(JSON.stringify({ room_id: currentRoomId, message: text }));
    messageInput.value = "";
  }

  function addChatMessage(msg) {
    const div = document.createElement("div");
    div.classList.add("message");
    if (msg.username === username) div.classList.add("my-message");

    div.innerHTML = `<div class="meta"><strong>${msg.username}</strong> • ${msg.time}</div><div class="text">${escapeHTML(msg.message)}</div>`;
    chatMessages.appendChild(div);
    scrollToBottom();
  }

  function addSystemMessage(text, time) {
    const div = document.createElement("div");
    div.classList.add("system-message");
    div.textContent = `${text} (${time})`;
    chatMessages.appendChild(div);
    scrollToBottom();
  }

  function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function escapeHTML(str) {
    return str.replace(
      /[&<>'"]/g,
      (tag) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          "'": "&#39;",
          '"': "&quot;",
        })[tag] || tag,
    );
  }

  sendBtn.addEventListener("click", sendMessage);
  messageInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") sendMessage();
  });

  const roomSettingsModal = document.getElementById("room-settings-modal");
  const roomSettingsBtn = document.getElementById("room-settings-btn");
  const closeSettingsBtn = document.getElementById("close-settings-btn");
  const saveRoomSettingsBtn = document.getElementById("save-room-settings-btn");
  const deleteRoomBtn = document.getElementById("delete-room-btn");
  const manageParticipantsList = document.getElementById(
    "manage-participants-list",
  );

  roomSettingsBtn.addEventListener("click", () => {
    const info = window.currentRoomInfo;
    if (!info) return;

    document.getElementById("edit-room-name").value = info.name;
    document.getElementById("edit-room-desc").value = info.description;
    document.getElementById("edit-room-pass").value = info.passcode;

    manageParticipantsList.innerHTML = "";
    info.participants.forEach((p) => {
      const li = document.createElement("li");
      li.style.display = "flex";
      li.style.justifyContent = "space-between";
      li.style.padding = "5px 0";
      li.style.borderBottom = "1px solid #333";

      let kickBtnHtml = "";
      if (p.username !== username) {
        kickBtnHtml = `<button onclick="kickUser(${p.id})" style="background:transparent; color:#ef4444; border:1px solid #ef4444; padding:2px 6px; font-size:0.8rem;">Видалити</button>`;
      } else {
        kickBtnHtml = `<span style="color: #aaa; font-size: 0.8rem;">(Ви)</span>`;
      }

      li.innerHTML = `<span>${escapeHTML(p.username)}</span> ${kickBtnHtml}`;
      manageParticipantsList.appendChild(li);
    });

    roomSettingsModal.classList.remove("hidden");
  });

  closeSettingsBtn.addEventListener("click", () =>
    roomSettingsModal.classList.add("hidden"),
  );

  saveRoomSettingsBtn.addEventListener("click", async () => {
    const name = document.getElementById("edit-room-name").value.trim();
    const desc = document.getElementById("edit-room-desc").value.trim();
    const pass = document.getElementById("edit-room-pass").value.trim();

    if (!name) return alert("Назва не може бути порожньою!");

    const token = localStorage.getItem("jwt_token");
    const res = await fetch("/api/rooms/update", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        room_id: currentRoomId,
        name: name,
        description: desc,
        passcode: pass,
      }),
    });

    if (res.ok) {
      roomSettingsModal.classList.add("hidden");
      showChatView(currentRoomId, name); 
    }
  });

  deleteRoomBtn.addEventListener("click", async () => {
    if (
      !confirm(
        "Ви впевнені, що хочете НАЗАВЖДИ видалити цю кімнату і всі повідомлення?",
      )
    )
      return;

    const token = localStorage.getItem("jwt_token");
    const res = await fetch("/api/rooms/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ room_id: currentRoomId }),
    });

    if (res.ok) {
      roomSettingsModal.classList.add("hidden");
      if (ws) {
        isManualClose = true;
        ws.close();
      } 
      showDashboard();
      connectWebSocket(); 
    }
  });

  window.kickUser = async function (targetId) {
    if (!confirm("Видалити цього користувача з кімнати?")) return;

    const token = localStorage.getItem("jwt_token");
    const res = await fetch("/api/rooms/kick", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ room_id: currentRoomId, target_id: targetId }),
    });

    if (res.ok) {
      roomSettingsModal.classList.add("hidden");
      showChatView(currentRoomId, currentRoomTitle.textContent);
      roomSettingsBtn.click(); 
    }
  };

  const logoutConfirmModal = document.getElementById("logout-confirm-modal");
  const cancelLogoutBtn = document.getElementById("cancel-logout-btn");
  const confirmLogoutBtn = document.getElementById("confirm-logout-btn");

  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      logoutConfirmModal.classList.remove("hidden");
    });
  }

  if (cancelLogoutBtn) {
    cancelLogoutBtn.addEventListener("click", () => {
      logoutConfirmModal.classList.add("hidden");
    });
  }

  if (confirmLogoutBtn) {
    confirmLogoutBtn.addEventListener("click", () => {
      logoutConfirmModal.classList.add("hidden");

      localStorage.removeItem("jwt_token");

      if (ws) {
        isManualClose = true;
        ws.close();
      }

      username = "";
      currentRoomId = null;

      showAuth();

      emailInput.value = "";
      passwordInput.value = "";
      if (usernameInput) usernameInput.value = "";
    });
  }
}
