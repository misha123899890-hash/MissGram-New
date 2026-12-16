'const socket = io();

const ROOMS = [
  { id: 'newyear', name: 'Новогодний чат', avatar: '🎄', desc: 'праздничный канал ивента' },
  { id: 'general', name: 'Общий', avatar: '💬', desc: 'основной чат' },
  { id: 'flood', name: 'Флудилка', avatar: '❄️', desc: 'свободное общение' }
];

const DEFAULT_AVATARS = ['🎄', '🐱', '🦊', '🐼', '🚀', '👾'];

let profile = JSON.parse(localStorage.getItem('missgram_tg_profile')) || {
  userId: 'u_' + Math.random().toString(36).slice(2, 9),
  name: '',
  avatar: '🎄',
  color: '#3390ec',
  badge: '',
  claimedDays: [],
  avatars: [...DEFAULT_AVATARS]
};

let activeChat = { type: 'room', id: 'newyear', title: 'Новогодний чат', avatar: '🎄', targetSocket: null };
let onlineUsers = [];
let history = { newyear: [], general: [], flood: [], dm: {} };
let serverDay = new Date().getDate();

let replyDraft = null;
let imageDraft = null;
let soundOn = true;
let snowOn = true;
let typingTimer = null;

const loginModal = document.getElementById('loginModal');
const appShell = document.getElementById('app');
const sidebarEl = document.getElementById('sidebar');
const messagesList = document.getElementById('messagesList');
const composerInput = document.getElementById('composerInput');
const scrollBottomBtn = document.getElementById('scrollBottomBtn');

// --- Звук уведомления ---
function playPing() {
  if (!soundOn) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1046, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch (_) {}
}

// --- Снег ---
const snowCanvas = document.getElementById('snowCanvas');
const snowCtx = snowCanvas.getContext('2d');
let snowFlakes = [];

function initSnow() {
  snowCanvas.width = window.innerWidth;
  snowCanvas.height = window.innerHeight;
  snowFlakes = Array.from({ length: 55 }, () => ({
    x: Math.random() * snowCanvas.width,
    y: Math.random() * snowCanvas.height,
    r: Math.random() * 2.5 + 1,
    v: Math.random() * 0.9 + 0.4
  }));
}
window.addEventListener('resize', initSnow);
initSnow();

function renderSnow() {
  snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
  if (snowOn) {
    snowCtx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    snowCtx.beginPath();
    for (const f of snowFlakes) {
      snowCtx.moveTo(f.x, f.y);
      snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      f.y += f.v;
      f.x += Math.sin(f.y * 0.01) * 0.4;
      if (f.y > snowCanvas.height) {
        f.y = -4;
        f.x = Math.random() * snowCanvas.width;
      }
    }
    snowCtx.fill();
  }
  requestAnimationFrame(renderSnow);
}
renderSnow();

// --- Профиль ---
function persistProfile() {
  localStorage.setItem('missgram_tg_profile', JSON.stringify(profile));
  document.getElementById('myAvatar').textContent = profile.avatar;
  document.getElementById('myName').textContent = profile.name || 'Пользователь';
  document.getElementById('myBadge').textContent = profile.badge || 'В сети';
  document.getElementById('eventProgressText').textContent =
    `Открыто подарков: ${profile.claimedDays.length} • Нажмите, чтобы забрать`;
}

function buildAvatarPicker() {
  const wrap = document.getElementById('avatarPicker');
  wrap.innerHTML = profile.avatars.map(av =>
    `<button type="button" class="av-btn ${profile.avatar === av ? 'active' : ''}" data-av="${av}">${av}</button>`
  ).join('');
  wrap.querySelectorAll('.av-btn').forEach(btn => {
    btn.onclick = () => {
      wrap.querySelectorAll('.av-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      profile.avatar = btn.dataset.av;
    };
  });
}

document.querySelectorAll('.color-dot').forEach(dot => {
  if (dot.dataset.col === profile.color) dot.classList.add('active');
  dot.onclick = () => {
    document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
    dot.classList.add('active');
    profile.color = dot.dataset.col;
  };
});

document.getElementById('joinBtn').onclick = () => {
  const name = document.getElementById('usernameInput').value.trim();
  if (!name) {
    document.getElementById('usernameInput').focus();
    return;
  }
  profile.name = name;
  persistProfile();
  loginModal.classList.add('hidden');
  appShell.classList.remove('hidden');
  socket.emit('join', profile);
  renderSidebar();
  renderChat();
};

document.getElementById('profileOpenBtn').onclick = () => {
  document.getElementById('usernameInput').value = profile.name;
  buildAvatarPicker();
  loginModal.classList.remove('hidden');
};

if (profile.name) {
  loginModal.classList.add('hidden');
  appShell.classList.remove('hidden');
  persistProfile();
  socket.emit('join', profile);
} else {
  buildAvatarPicker();
}

// --- Ежедневные подарки ---
const eventModal = document.getElementById('eventModal');
document.getElementById('openEventBtn').onclick = () => {
  renderCalendar();
  eventModal.classList.remove('hidden');
};
document.getElementById('closeEventBtn').onclick = () => eventModal.classList.add('hidden');

function renderCalendar() {
  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';
  for (let day = 16; day <= 31; day++) {
    const claimed = profile.claimedDays.includes(day);
    const isToday = day === serverDay;
    const locked = day > serverDay;

    const tile = document.createElement('div');
    tile.className = `day-tile ${claimed ? 'claimed' : ''} ${isToday ? 'today' : ''} ${locked ? 'locked' : ''}`;
    tile.innerHTML = `
      <div class="day-tile-num">${day} дек</div>
      <div class="day-tile-icon">${claimed ? '✅' : locked ? '🔒' : '🎁'}</div>
      <div class="day-tile-state">${claimed ? 'Получено' : locked ? 'Скоро' : 'Открыть'}</div>
    `;
    if (!locked) {
      tile.onclick = () => socket.emit('claim_gift', day);
    }
    grid.appendChild(tile);
  }
}

socket.on('gift_claimed', ({ day, gift }) => {
  if (!profile.claimedDays.includes(day)) {
    profile.claimedDays.push(day);
  }
  if (gift.type === 'avatar' && !profile.avatars.includes(gift.value)) {
    profile.avatars.push(gift.value);
    profile.avatar = gift.value;
  }
  if (gift.type === 'badge') {
    profile.badge = gift.value;
  }
  persistProfile();
  socket.emit('update_profile', {
    name: profile.name,
    avatar: profile.avatar,
    color: profile.color,
    badge: profile.badge
  });

  const alertBox = document.getElementById('giftAlert');
  alertBox.classList.remove('hidden');
  alertBox.innerHTML = `<b>${gift.title} (${gift.value})</b> — ${gift.desc}. Применено к вашему профилю.`;
  playPing();
  renderCalendar();
  renderSidebar();
});

// --- Единый список чатов в стиле Telegram ---
function getLastMessageMeta(key) {
  const list = key.startsWith('dm:') ? (history.dm[key.slice(3)] || []) : (history[key] || []);
  if (!list.length) return { preview: '', time: '' };
  const last = list[list.length - 1];
  const label = last.text || (last.image ? '📷 Фотография' : last.audio ? '🎤 Голосовое сообщение' : '');
  return { preview: label, time: last.time || '' };
}

function renderSidebar() {
  const query = document.getElementById('searchChatsInput').value.trim().toLowerCase();
  const listEl = document.getElementById('chatSidebarList');
  listEl.innerHTML = '';

  const roomsLabel = document.createElement('div');
  roomsLabel.className = 'tg-section-label';
  roomsLabel.textContent = 'Чаты';
  listEl.appendChild(roomsLabel);

  ROOMS.filter(r => !query || r.name.toLowerCase().includes(query)).forEach(room => {
    const isActive = activeChat.type === 'room' && activeChat.id === room.id;
    const meta = getLastMessageMeta(room.id);
    const row = document.createElement('div');
    row.className = `tg-chat-row ${isActive ? 'active' : ''}`;
    row.innerHTML = `
      <div class="tg-avatar">${room.avatar}</div>
      <div class="tg-row-body">
        <div class="tg-row-top">
          <span class="tg-row-name">${escapeHtml(room.name)}</span>
          <span class="tg-row-time">${meta.time}</span>
        </div>
        <div class="tg-row-sub">${escapeHtml(meta.preview || room.desc)}</div>
      </div>
    `;
    row.onclick = () => {
      activeChat = {
        type: 'room',
        id: room.id,
        title: room.name,
        avatar: room.avatar,
        desc: room.desc,
        targetSocket: null
      };
      selectChatView();
    };
    listEl.appendChild(row);
  });

  const peers = onlineUsers.filter(u => u.socketId !== socket.id && (!query || u.name.toLowerCase().includes(query)));
  const usersLabel = document.createElement('div');
  usersLabel.className = 'tg-section-label';
  usersLabel.textContent = `В сети (${peers.length})`;
  listEl.appendChild(usersLabel);

  peers.forEach(u => {
    const isActive = activeChat.type === 'dm' && activeChat.targetSocket === u.socketId;
    const meta = getLastMessageMeta('dm:' + u.socketId);
    const row = document.createElement('div');
    row.className = `tg-chat-row ${isActive ? 'active' : ''}`;
    row.innerHTML = `
      <div class="tg-avatar">
        ${u.avatar}
        <span class="tg-online-dot"></span>
      </div>
      <div class="tg-row-body">
        <div class="tg-row-top">
          <span class="tg-row-name">${escapeHtml(u.name)}</span>
          <span class="tg-row-time">${meta.time}</span>
        </div>
        <div class="tg-row-sub">${escapeHtml(meta.preview || u.badge || 'в сети')}</div>
      </div>
    `;
    row.onclick = () => {
      activeChat = {
        type: 'dm',
        id: 'dm:' + u.socketId,
        title: u.name,
        avatar: u.avatar,
        desc: u.badge || 'в сети',
        targetSocket: u.socketId
      };
      selectChatView();
    };
    listEl.appendChild(row);
  });
}

function selectChatView() {
  document.getElementById('chatTitle').textContent = activeChat.title;
  document.getElementById('headerAvatar').textContent = activeChat.avatar;
  document.getElementById('chatSubtitle').textContent = activeChat.desc || '';
  sidebarEl.classList.add('hidden-mobile');
  renderSidebar();
  renderChat();
}

document.getElementById('backToChatsBtn').onclick = () => {
  sidebarEl.classList.remove('hidden-mobile');
};

document.getElementById('searchChatsInput').oninput = renderSidebar;

// --- Сокеты ---
socket.on('init_data', ({ history: serverHistory, serverDay: sDay }) => {
  history.newyear = serverHistory.newyear || [];
  history.general = serverHistory.general || [];
  history.flood = serverHistory.flood || [];
  serverDay = sDay;
  renderSidebar();
  renderChat();
});

socket.on('users_update', (list) => {
  onlineUsers = list;
  renderSidebar();
});

socket.on('new_message', (msg) => {
  if (msg.room === 'dm') {
    const peer = msg.senderSocket === socket.id ? msg.targetSocket : msg.senderSocket;
    if (!history.dm[peer]) history.dm[peer] = [];
    history.dm[peer].push(msg);
  } else if (history[msg.room]) {
    history[msg.room].push(msg);
  }

  renderSidebar();

  const isCurrent =
    (activeChat.type === 'room' && msg.room === activeChat.id) ||
    (activeChat.type === 'dm' && msg.room === 'dm' &&
      (msg.senderSocket === activeChat.targetSocket || msg.targetSocket === activeChat.targetSocket));

  if (isCurrent) {
    renderChat();
  }
  if (msg.senderId !== profile.userId) {
    playPing();
  }
});

socket.on('reaction_sync', ({ msgId, room, reactions }) => {
  const list = history[room] || [];
  const item = list.find(m => m.id === msgId);
  if (item) {
    item.reactions = reactions;
    if (activeChat.type === 'room' && activeChat.id === room) renderChat();
  }
});

socket.on('message_deleted', ({ msgId, room }) => {
  if (room === 'dm') {
    Object.keys(history.dm).forEach(k => {
      history.dm[k] = history.dm[k].filter(m => m.id !== msgId);
    });
  } else if (history[room]) {
    history[room] = history[room].filter(m => m.id !== msgId);
  }
  renderSidebar();
  renderChat();
});

// --- Рендер сообщений ---
function getActiveMessages() {
  if (activeChat.type === 'dm') {
    return history.dm[activeChat.targetSocket] || [];
  }
  return history[activeChat.id] || [];
}

function renderChat() {
  const list = getActiveMessages();
  messagesList.innerHTML = '';

  list.forEach((msg, idx) => {
    const isOut = msg.senderId === profile.userId;
    const prev = list[idx - 1];
    const isGrouped = prev && prev.senderId === msg.senderId;

    const group = document.createElement('div');
    group.className = `tg-msg-group ${isOut ? 'out' : ''} ${isGrouped ? 'grouped' : ''}`;

    const reactionsHtml = Object.entries(msg.reactions || {}).map(([emoji, ids]) => {
      const hasMine = ids.includes(profile.userId);
      return `<button type="button" class="tg-react-btn ${hasMine ? 'active' : ''}" onclick="toggleReaction('${msg.id}', '${emoji}')">${emoji} ${ids.length}</button>`;
    }).join('');

    group.innerHTML = `
      <div class="tg-msg-avatar">${msg.senderAvatar}</div>
      <div class="tg-bubble">
        ${!isOut && !isGrouped ? `
          <div class="tg-sender-line" style="color:${escapeAttr(msg.senderColor || '#3390ec')}">
            <span>${escapeHtml(msg.senderName)}</span>
            ${msg.senderBadge ? `<span class="tg-badge-chip">${escapeHtml(msg.senderBadge)}</span>` : ''}
          </div>
        ` : ''}
        ${msg.replyTo ? `
          <div class="tg-quote">
            <b>${escapeHtml(msg.replyTo.name)}</b>: ${escapeHtml(msg.replyTo.text)}
          </div>
        ` : ''}
        ${msg.text ? `<div class="tg-msg-text">${escapeHtml(msg.text)}</div>` : ''}
        ${msg.image ? `<img src="${msg.image}" class="tg-msg-img" alt="фото" />` : ''}
        ${msg.audio ? `<audio controls class="tg-msg-audio" src="${msg.audio}"></audio>` : ''}
        ${reactionsHtml ? `<div class="tg-reactions">${reactionsHtml}</div>` : ''}
        <div class="tg-msg-meta">
          <span class="tg-hover-tools">
            <button type="button" class="tg-tiny-btn" onclick="toggleReaction('${msg.id}', '👍')" title="Нравится">👍</button>
            <button type="button" class="tg-tiny-btn" onclick="toggleReaction('${msg.id}', '🎄')" title="Новогодняя реакция">🎄</button>
            <button type="button" class="tg-tiny-btn" onclick="prepareReply('${escapeAttr(msg.senderName)}', '${escapeAttr(msg.text || 'медиафайл')}')" title="Ответить">↩</button>
            ${isOut ? `<button type="button" class="tg-tiny-btn" onclick="removeMsg('${msg.id}')" title="Удалить">🗑</button>` : ''}
          </span>
          <span>${msg.time}</span>
          ${isOut ? `<span>✓✓</span>` : ''}
        </div>
      </div>
    `;
    messagesList.appendChild(group);
  });

  messagesList.scrollTop = messagesList.scrollHeight;
}

window.toggleReaction = (msgId, emoji) => {
  socket.emit('toggle_reaction', {
    msgId,
    room: activeChat.type === 'dm' ? 'dm' : activeChat.id,
    emoji,
    targetSocket: activeChat.targetSocket
  });
};

window.removeMsg = (msgId) => {
  socket.emit('delete_message', {
    msgId,
    room: activeChat.type === 'dm' ? 'dm' : activeChat.id,
    targetSocket: activeChat.targetSocket
  });
};

window.prepareReply = (name, text) => {
  replyDraft = { name, text: text.slice(0, 60) };
  document.getElementById('replyAuthor').textContent = name;
  document.getElementById('replyText').textContent = replyDraft.text;
  document.getElementById('replyBar').classList.remove('hidden');
  composerInput.focus();
};

document.getElementById('cancelReplyBtn').onclick = () => {
  replyDraft = null;
  document.getElementById('replyBar').classList.add('hidden');
};

// Фото и голосовые
document.getElementById('photoInput').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    imageDraft = reader.result;
    document.getElementById('mediaLabel').textContent = `📷 ${file.name}`;
    document.getElementById('mediaBar').classList.remove('hidden');
  };
  reader.readAsDataURL(file);
  e.target.value = '';
};

document.getElementById('cancelMediaBtn').onclick = () => {
  imageDraft = null;
  document.getElementById('mediaBar').classList.add('hidden');
};

let recorder = null;
let chunks = [];
const micBtn = document.getElementById('micBtn');

micBtn.onclick = async () => {
  if (recorder && recorder.state === 'recording') {
    recorder.stop();
    micBtn.classList.remove('recording');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream);
    chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'audio/webm' });
      const reader = new FileReader();
      reader.onload = () => {
        socket.emit('send_message', {
          room: activeChat.type === 'dm' ? 'dm' : activeChat.id,
          targetSocket: activeChat.targetSocket,
          audio: reader.result,
          replyTo: replyDraft
        });
        resetComposerDrafts();
      };
      reader.readAsDataURL(blob);
      stream.getTracks().forEach(t => t.stop());
    };
    recorder.start();
    micBtn.classList.add('recording');
  } catch (_) {
    alert('Микрофон недоступен');
  }
};

function resetComposerDrafts() {
  replyDraft = null;
  imageDraft = null;
  document.getElementById('replyBar').classList.add('hidden');
  document.getElementById('mediaBar').classList.add('hidden');
}

document.getElementById('composerForm').onsubmit = (e) => {
  e.preventDefault();
  const text = composerInput.value.trim();
  if (!text && !imageDraft) return;

  socket.emit('send_message', {
    room: activeChat.type === 'dm' ? 'dm' : activeChat.id,
    targetSocket: activeChat.targetSocket,
    text,
    image: imageDraft,
    replyTo: replyDraft
  });

  composerInput.value = '';
  resetComposerDrafts();
  socket.emit('typing', {
    room: activeChat.type === 'dm' ? 'dm' : activeChat.id,
    targetSocket: activeChat.targetSocket,
    isTyping: false
  });
};

// Печатает...
composerInput.oninput = () => {
  socket.emit('typing', {
    room: activeChat.type === 'dm' ? 'dm' : activeChat.id,
    targetSocket: activeChat.targetSocket,
    isTyping: true
  });
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => {
    socket.emit('typing', {
      room: activeChat.type === 'dm' ? 'dm' : activeChat.id,
      targetSocket: activeChat.targetSocket,
      isTyping: false
    });
  }, 1500);
};

socket.on('user_typing', ({ room, fromSocket, name, isTyping }) => {
  const match =
    (room === 'dm' && activeChat.type === 'dm' && activeChat.targetSocket === fromSocket) ||
    (room !== 'dm' && activeChat.type === 'room' && activeChat.id === room);
  if (!match) return;
  document.getElementById('chatSubtitle').textContent = isTyping ? `${name} печатает...` : (activeChat.desc || '');
});

// Кнопка прокрутки вниз
messagesList.onscroll = () => {
  const nearBottom = messagesList.scrollHeight - messagesList.scrollTop - messagesList.clientHeight < 120;
  scrollBottomBtn.classList.toggle('hidden', nearBottom);
};
scrollBottomBtn.onclick = () => {
  messagesList.scrollTop = messagesList.scrollHeight;
};

// Переключатели темы, звука, снега
document.getElementById('themeBtn').onclick = (e) => {
  const html = document.documentElement;
  const dark = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', dark ? 'light' : 'dark');
  e.target.textContent = dark ? '🌙' : '☀️';
};

document.getElementById('soundBtn').onclick = (e) => {
  soundOn = !soundOn;
  e.target.textContent = soundOn ? '🔔' : '🔕';
};

document.getElementById('snowBtn').onclick = (e) => {
 
