const socket = io();

// Состояние пользователя (сохраняем в localStorage)
let profile = JSON.parse(localStorage.getItem('missgram_profile')) || {
  userId: 'u_' + Math.random().toString(36).slice(2, 9),
  name: '',
  avatar: '🎄',
  color: '#3b82f6',
  badge: '',
  openedDays: [],
  unlockedAvatars: ['🎄', '🐱', '🦊', '🐼', '🚀', '👾']
};

let currentRoom = 'newyear'; // 'newyear' | 'general' | 'flood' | 'dm'
let dmTarget = null; // { socketId, name }
let historyStore = { newyear: [], general: [], flood: [], dm: {} };
let dailyGifts = {};
let serverDay = new Date().getDate();

let replyTo = null;
let pendingImage = null;
let soundEnabled = true;
let snowEnabled = true;
let typingTimeout = null;

// Элементы DOM
const loginModal = document.getElementById('loginModal');
const appEl = document.getElementById('app');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const composerPreview = document.getElementById('composerPreview');

// --- 1. Звуковой синтезатор (без внешних mp3 файлов) ---
function playJingle() {
  if (!soundEnabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch (e) {}
}

// --- 2. Падающий снег ---
const canvas = document.getElementById('snowCanvas');
const ctx = canvas.getContext('2d');
let flakes = [];

function resizeSnow() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeSnow);
resizeSnow();

for (let i = 0; i < 65; i++) {
  flakes.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 3 + 1,
    d: Math.random() * 1 + 0.5
  });
}

function drawSnow() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (snowEnabled) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    flakes.forEach(f => {
      ctx.moveTo(f.x, f.y);
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      f.y += f.d;
      f.x += Math.sin(f.y * 0.01) * 0.5;
      if (f.y > canvas.height) { f.y = -5; f.x = Math.random() * canvas.width; }
    });
    ctx.fill();
  }
  requestAnimationFrame(drawSnow);
}
drawSnow();

// --- 3. Вход и профиль ---
function saveProfile() {
  localStorage.setItem('missgram_profile', JSON.stringify(profile));
  document.getElementById('myAvatarDisplay').textContent = profile.avatar;
  document.getElementById('myNameDisplay').textContent = profile.name;
  document.getElementById('myBadgeDisplay').textContent = profile.badge || 'Участник ивента 🎄';
}

function renderAvatarPicker() {
  const picker = document.getElementById('avatarPicker');
  picker.innerHTML = profile.unlockedAvatars.map(av =>
    `<button type="button" class="av-opt ${profile.avatar === av ? 'active' : ''}" data-av="${av}">${av}</button>`
  ).join('');
  picker.querySelectorAll('.av-opt').forEach(btn => {
    btn.onclick = () => {
      picker.querySelectorAll('.av-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      profile.avatar = btn.dataset.av;
    };
  });
}

document.querySelectorAll('.col-opt').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.col-opt').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    profile.color = btn.dataset.col;
  };
});

document.getElementById('joinBtn').onclick = () => {
  const name = document.getElementById('usernameInput').value.trim();
  if (!name) return alert('Введи свой никнейм!');
  profile.name = name;
  saveProfile();
  loginModal.classList.add('hidden');
  appEl.classList.remove('hidden');
  socket.emit('join', profile);
};

document.getElementById('editProfileBtn').onclick = () => {
  document.getElementById('usernameInput').value = profile.name;
  renderAvatarPicker();
  loginModal.classList.remove('hidden');
};

if (profile.name) {
  loginModal.classList.add('hidden');
  appEl.classList.remove('hidden');
  saveProfile();
  socket.emit('join', profile);
} else {
  renderAvatarPicker();
}

// --- 4. Новогодний Адвент-Календарь ---
const eventModal = document.getElementById('eventModal');
document.getElementById('openEventBtn').onclick = () => {
  renderCalendar();
  eventModal.classList.remove('hidden');
};
document.getElementById('closeEventBtn').onclick = () => eventModal.classList.add('hidden');

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';
  for (let d = 16; d <= 31; d++) {
    const isOpened = profile.openedDays.includes(d);
    const isToday = d === serverDay;
    const isLocked = d > serverDay;

    const box = document.createElement('div');
    box.className = `day-box ${isOpened ? 'opened' : ''} ${isToday ? 'today' : ''} ${isLocked ? 'locked' : ''}`;
    box.innerHTML = `
      <div class="day-num">${d} дек</div>
      <div class="day-icon">${isOpened ? '✨' : (isLocked ? '🔒' : '🎁')}</div>
      <div class="day-status">${isOpened ? 'Открыто' : (isLocked ? 'Скоро' : 'Забрать!')}</div>
    `;

    if (!isLocked) {
      box.onclick = () => socket.emit('claim_gift', d);
    }
    grid.appendChild(box);
  }
}

socket.on('gift_claimed', ({ day, gift }) => {
  if (!profile.openedDays.includes(day)) {
    profile.openedDays.push(day);
  }
  if (gift.type === 'avatar' && !profile.unlockedAvatars.includes(gift.value)) {
    profile.unlockedAvatars.push(gift.value);
    profile.avatar = gift.value;
  }
  if (gift.type === 'badge') {
    profile.badge = gift.value;
  }
  saveProfile();
  socket.emit('update_profile', { avatar: profile.avatar, badge: profile.badge });

  const alertEl = document.getElementById('giftAlert');
  alertEl.classList.remove('hidden');
  alertEl.innerHTML = `🎉 Ты получил: <strong>${gift.title}</strong> (${gift.value})!<br><small>${gift.desc} Уже применено к профилю!</small>`;
  playJingle();
  renderCalendar();
});

// --- 5. Переключение комнат и ЛС ---
document.querySelectorAll('#roomsList .chat-item').forEach(item => {
  item.onclick = () => {
    document.querySelectorAll('.chat-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    currentRoom = item.dataset.room;
    dmTarget = null;
    document.getElementById('currentChatTitle').textContent = item.querySelector('.chat-name').textContent;
    document.getElementById('sidebar').classList.remove('open');
    renderMessages();
  };
});

socket.on('users_update', (list) => {
  document.getElementById('onlineCount').textContent = list.length;
  const usersList = document.getElementById('usersList');
  usersList.innerHTML = '';

  list.forEach(u => {
    if (u.socketId === socket.id) return;
    const div = document.createElement('div');
    div.className = `chat-item ${currentRoom === 'dm' && dmTarget?.socketId === u.socketId ? 'active' : ''}`;
    div.innerHTML = `
      <div class="chat-icon">${u.avatar}<span class="online-dot"></span></div>
      <div class="chat-info">
        <div class="chat-name">${escapeHtml(u.name)} ${u.badge ? `<small>${u.badge}</small>` : ''}</div>
        <div class="chat-sub">Нажмите для личного чата</div>
      </div>
    `;
    div.onclick = () => {
      document.querySelectorAll('.chat-item').forEach(i => i.classList.remove('active'));
      div.classList.add('active');
      currentRoom = 'dm';
      dmTarget = u;
      document.getElementById('currentChatTitle').textContent = `💌 ЛС: ${u.name}`;
      document.getElementById('sidebar').classList.remove('open');
      renderMessages();
    };
    usersList.appendChild(div);
  });
});

// --- 6. Сообщения, картинки, голосовые и реакции ---
socket.on('init_data', ({ history, gifts, serverDay: sDay }) => {
  historyStore.newyear = history.newyear || [];
  historyStore.general = history.general || [];
  historyStore.flood = history.flood || [];
  dailyGifts = gifts;
  serverDay = sDay;
  renderMessages();
});

socket.on('new_message', (msg) => {
  if (msg.room === 'dm') {
    const peerSocket = msg.senderSocket === socket.id ? msg.targetSocket : msg.senderSocket;
    if (!historyStore.dm[peerSocket]) historyStore.dm[peerSocket] = [];
    historyStore.dm[peerSocket].push(msg);
    if (currentRoom === 'dm' && dmTarget?.socketId === peerSocket) {
      appendMessage(msg);
    }
  } else {
    historyStore[msg.room].push(msg);
    if (currentRoom === msg.room) {
      appendMessage(msg);
    }
  }

  if (msg.senderId !== profile.userId) playJingle();
});

socket.on('reaction_sync', ({ msgId, room, reactions }) => {
  const list = historyStore[room] || [];
  const msg = list.find(m => m.id === msgId);
  if (msg) {
    msg.reactions = reactions;
    if (currentRoom === room) renderMessages();
  }
});

socket.on('message_deleted', ({ msgId, room }) => {
  if (room === 'dm') {
    Object.values(historyStore.dm).forEach(arr => {
      const i = arr.findIndex(m => m.id === msgId);
      if (i !== -1) arr.splice(i, 1);
    });
  } else if (historyStore[room]) {
    historyStore[room] = historyStore[room].filter(m => m.id !== msgId);
  }
  renderMessages();
});

function renderMessages() {
  messagesContainer.innerHTML = '';
  const list = currentRoom === 'dm'
    ? (historyStore.dm[dmTarget?.socketId] || [])
    : (historyStore[currentRoom] || []);
  list.forEach(appendMessage);
}

function appendMessage(msg) {
  const isOwn = msg.senderId === profile.userId;
  const row = document.createElement('div');
  row.className = `msg-row ${isOwn ? 'own' : ''}`;

  const reactionsHtml = Object.entries(msg.reactions || {}).map(([em, users]) =>
    `<button class="react-chip" onclick="sendReaction('${msg.id}', '${em}')">${em} ${users.length}</button>`
  ).join('');

  row.innerHTML = `
    <div class="msg-avatar">${msg.senderAvatar}</div>
    <div class="msg-bubble">
      <div class="msg-author" style="color: ${isOwn ? '#fff' : msg.senderColor}">
        <span>${escapeHtml(msg.senderName)}</span>
        ${msg.senderBadge ? `<span class="badge-tag">${msg.senderBadge}</span>` : ''}
      </div>
      ${msg.replyTo ? `<div class="reply-quote">↩️ <strong>${escapeHtml(msg.replyTo.name)}:</strong> ${escapeHtml(msg.replyTo.text)}</div>` : ''}
      ${msg.text ? `<div>${escapeHtml(msg.text)}</div>` : ''}
      ${msg.image ? `<img src="${msg.image}" class="msg-img" />` : ''}
      ${msg.audio ? `<audio controls src="${msg.audio}"></audio>` : ''}
      <div class="reactions-bar">${reactionsHtml}</div>
      <div class="msg-footer">
        <span>${msg.time}</span>
        <div class="msg-actions">
          <button class="mini-btn" onclick="sendReaction('${msg.id}', '❤️')">❤️</button>
          <button class="mini-btn" onclick="sendReaction('${msg.id}', '🎄')">🎄</button>
          <button class="mini-btn" onclick="sendReaction('${msg.id}', '😂')">😂</button>
          <button class="mini-btn" onclick="setReply('${escapeAttr(msg.senderName)}', '${escapeAttr(msg.text || 'Медиа')}')">↩️</button>
          ${isOwn ? `<button class="mini-btn" onclick="deleteMsg('${msg.id}')">🗑️</button>` : ''}
        </div>
      </div>
    </div>
  `;
  messagesContainer.appendChild(row);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

window.sendReaction = (msgId, emoji) => {
  socket.emit('toggle_reaction', {
    msgId,
    room: currentRoom,
    emoji,
    targetSocket: dmTarget?.socketId
  });
};

window.deleteMsg = (msgId) => {
  socket.emit('delete_message', {
    msgId,
    room: currentRoom,
    targetSocket: dmTarget?.socketId
  });
};

window.setReply = (name, text) => {
  replyTo = { name, text: text.slice(0, 50) };
  updatePreview();
  messageInput.focus();
};

function updatePreview() {
  if (!replyTo && !pendingImage) {
    composerPreview.classList.add('hidden');
    return;
  }
  composerPreview.classList.remove('hidden');
  composerPreview.innerHTML = `
    <span>${replyTo ? `↩️ Ответ для <b>${escapeHtml(replyTo.name)}</b>: ${escapeHtml(replyTo.text)}` : '🖼️ Картинка готова к отправке'}</span>
    <button type="button" class="mini-btn" onclick="clearPreview()">✖</button>
  `;
}

window.clearPreview = () => {
  replyTo = null;
  pendingImage = null;
  updatePreview();
};

// Загрузка картинки
document.getElementById('imageInput').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    pendingImage = reader.result;
    updatePreview();
  };
  reader.readAsDataURL(file);
  e.target.value = '';
};

// Запись голосового сообщения
let mediaRecorder = null;
let audioChunks = [];
const voiceBtn = document.getElementById('voiceBtn');

voiceBtn.onclick = async () => {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    voiceBtn.classList.remove('recording');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];
    mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
    mediaRecorder.onstop = () => {
      const blob = new Blob(audioChunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onload = () => {
        socket.emit('send_message', {
          room: currentRoom,
          targetSocket: dmTarget?.socketId,
          audio: reader.result,
          replyTo
        });
        clearPreview();
      };
      reader.readAsDataURL(blob);
      stream.getTracks().forEach(t => t.stop());
    };
    mediaRecorder.start();
    voiceBtn.classList.add('recording');
  } catch (err) {
    alert('Нет доступа к микрофону!');
  }
};

// Отправка текста/картинки
document.getElementById('messageForm').onsubmit = (e) => {
  e.preventDefault();
  const text = messageInput.value.trim();
  if (!text && !pendingImage) return;

  socket.emit('send_message', {
    room: currentRoom,
    targetSocket: dmTarget?.socketId,
    text,
    image: pendingImage,
    replyTo
  });

  messageInput.value = '';
  clearPreview();
  socket.emit('typing', { room: currentRoom, targetSocket: dmTarget?.socketId, isTyping: false });
};

// Индикатор "печатает..."
messageInput.oninput = () => {
  socket.emit('typing', { room: currentRoom, targetSocket: dmTarget?.socketId, isTyping: true });
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    socket.emit('typing', { room: currentRoom, targetSocket: dmTarget?.socketId, isTyping: false });
  }, 1500);
};

socket.on('user_typing', ({ room, fromSocket, name, isTyping }) => {
  const isMatch = (room === 'dm' && currentRoom === 'dm' && dmTarget?.socketId === fromSocket) || (room === currentRoom && room !== 'dm');
  if (!isMatch) return;
  document.getElementById('typingIndicator').textContent = isTyping ? `${name} печатает...` : '';
});

// Переключатели темы, звука, снега и мобильного меню
document.getElementById('themeToggleBtn').onclick = (e) => {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');
  e.target.textContent = isDark ? '🌙' : '☀️';
};

document.getElementById('soundToggleBtn').onclick = (e) => {
  soundEnabled = !soundEnabled;
  e.target.textContent = soundEnabled ? '🔔' : '🔕';
};

document.getElementById('snowToggleBtn').onclick = (e) => {
  snowEnabled = !snowEnabled;
  e.target.style.opacity = snowEnabled ? '1' : '0.4';
};

document.getElementById('mobileMenuBtn').onclick = () => {
  document.getElementById('sidebar').classList.toggle('open');
};

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
function escapeAttr(str) {
  return String(str).replace(/'/g, "\\'").replace(/\n/g, ' ');
  }
  
