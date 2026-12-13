const socket = io();
let currentUser = null;
let allChats = [];
let allUsers = [];
let activeChat = null;
let tempPhone = '';

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3500);
}

// --- АВТОРИЗАЦИЯ ---
function requestCode() {
  const countryCode = document.getElementById('country-code').value;
  const rawPhone = document.getElementById('inp-phone').value.trim();
  tempPhone = countryCode + rawPhone.replace(/[^\d]/g, '');
  socket.emit('request_code', { phone: tempPhone });
}

socket.on('code_sent', ({ phone, demoCode }) => {
  tempPhone = phone;
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('step-code').classList.remove('hidden');
  document.getElementById('code-phone-title').textContent = phone;
  toast('Код: ' + demoCode);
});

function verifyCode() {
  const code = document.getElementById('inp-code').value;
  socket.emit('verify_code', { phone: tempPhone, code: code, deviceId: navigator.userAgent });
}

socket.on('need_register', ({ phone }) => {
  tempPhone = phone;
  document.getElementById('step-code').classList.add('hidden');
  document.getElementById('step-reg').classList.remove('hidden');
});

function completeRegister() {
  socket.emit('complete_register', {
    phone: tempPhone,
    firstName: document.getElementById('inp-fname').value,
    lastName: document.getElementById('inp-lname').value,
    username: document.getElementById('inp-uname').value,
    password: document.getElementById('inp-reg-pass').value,
    deviceId: navigator.userAgent
  });
}

socket.on('auth_err', (msg) => toast('⚠️ ' + msg));
socket.on('toast_err', (msg) => toast('⚠️ ' + msg));
socket.on('toast_ok', (msg) => toast(msg));
socket.on('account_frozen', () => toast('❄️ Аккаунт заморожен'));
socket.on('banned', () => { toast('Аккаунт заблокирован'); setTimeout(() => location.reload(), 2000); });

socket.on('auth_ok', ({ user, chats, users }) => {
  currentUser = user;
  allChats = chats;
  allUsers = users;
  localStorage.setItem('missgram_phone', user.phone);
  document.cookie = `missgram_phone=${user.phone}; max-age=${365*24*60*60}; path=/; SameSite=Lax`;
  
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('step-code').classList.add('hidden');
  document.getElementById('step-pass').classList.add('hidden');
  document.getElementById('step-reg').classList.add('hidden');
  
  switchTab('chats');
  updateUI();
});

socket.on('user_updated', (user) => { currentUser = user; updateUI(); });
socket.on('users_updated', (users) => { allUsers = users; renderContacts(); });

// --- ОТРИСОВКА ПРОФИЛЯ ---
function updateUI() {
  if (!currentUser) return;
  
  const avatarEl = document.getElementById('prof-avatar');
  if (currentUser.avatar) {
    avatarEl.style.backgroundImage = `url(${currentUser.avatar})`;
    avatarEl.textContent = '';
  } else {
    avatarEl.style.backgroundImage = 'none';
    avatarEl.textContent = (currentUser.firstName || 'U').charAt(0).toUpperCase();
  }

  document.getElementById('prof-name').textContent = `${currentUser.firstName} ${currentUser.lastName || ''}`.trim();
  document.getElementById('prof-uname').textContent = '@' + currentUser.username;
  document.getElementById('prof-phone').textContent = currentUser.hidePhone ? 'Номер скрыт' : currentUser.phone;
  document.getElementById('prof-stars').textContent = currentUser.stars;
  document.getElementById('prof-ton').textContent = currentUser.ton;
  
  // Новогодний значок
  const newYearBadge = document.getElementById('prof-newyear-badge');
  if (currentUser.newYearBadge) newYearBadge.classList.remove('hidden');
  else newYearBadge.classList.add('hidden');

  // Переключатель номера
  const toggle = document.getElementById('set-phone-toggle');
  if (toggle) toggle.textContent = currentUser.hidePhone ? '🔒' : '🔓';

  // Настройки профиля
  document.getElementById('set-fname').value = currentUser.firstName;
  document.getElementById('set-lname').value = currentUser.lastName || '';
  document.getElementById('set-uname').value = currentUser.username;
  document.getElementById('set-bio').value = currentUser.bio || '';

  renderChats();
  renderContacts();
}

function switchTab(tab) {
  const tabs = ['chats', 'contacts', 'settings', 'profile', 'phone'];
  tabs.forEach(t => {
    document.getElementById('tab-' + t).classList.toggle('hidden', t !== tab);
    document.getElementById('nav-' + t).classList.toggle('active', t === tab);
  });
}

function saveProfile() {
  socket.emit('update_profile', {
    phone: currentUser.phone,
    firstName: document.getElementById('set-fname').value,
    lastName: document.getElementById('set-lname').value,
    username: document.getElementById('set-uname').value,
    bio: document.getElementById('set-bio').value,
    avatar: currentUser.avatar
  });
  toast('Профиль обновлен');
}

// Скрытие номера
function togglePhoneVisibility() {
  if (!currentUser) return;
  currentUser.hidePhone = !currentUser.hidePhone;
  updateUI();
  toast(currentUser.hidePhone ? 'Номер скрыт' : 'Номер виден всем');
}

// --- ЧАТЫ ---
function renderChats() {
  const list = document.getElementById('chats-list');
  list.innerHTML = '';
  allChats.forEach(c => {
    const item = el('div', 'chat-item');
    item.onclick = () => openChat(c);
    const av = el('div', 'avatar', (c.title || 'C').charAt(0));
    const info = el('div', 'chat-info');
    info.innerHTML = `<div class="chat-top"><div class="chat-name">${c.title}</div><div class="chat-time">${c.lastTime || ''}</div></div><div class="chat-last">${c.lastMessage || 'Нет сообщений'}</div>`;
    item.append(av, info);
    list.appendChild(item);
  });
}

function renderContacts() {
  const list = document.getElementById('contacts-list');
  list.innerHTML = '';
  allUsers.filter(u => u.phone !== currentUser.phone).forEach(u => {
    const item = el('div', 'chat-item');
    item.onclick = () => socket.emit('open_private_chat', { myPhone: currentUser.phone, targetUsername: u.username });
    const av = el('div', 'avatar', (u.firstName || 'U').charAt(0));
    const info = el('div', 'chat-info');
    info.innerHTML = `<div class="chat-top"><div class="chat-name">${u.firstName} ${u.lastName || ''}</div></div><div class="chat-last">@${u.username}</div>`;
    item.append(av, info);
    list.appendChild(item);
  });
}

function openChat(chat) {
  activeChat = chat;
  document.getElementById('room-title').textContent = chat.title;
  document.getElementById('chat-room').classList.remove('hidden');
  socket.emit('load_messages', { chatId: chat.chatId });
}

function closeChat() {
  activeChat = null;
  document.getElementById('chat-room').classList.add('hidden');
}

socket.on('chat_messages', ({ chatId, messages }) => {
  if (!activeChat || activeChat.chatId !== chatId) return;
  const area = document.getElementById('messages-area');
  area.innerHTML = '';
  messages.forEach(appendMessage);
});

socket.on('new_message', (msg) => {
  if (activeChat && activeChat.chatId === msg.chatId) appendMessage(msg);
});

function appendMessage(m) {
  const area = document.getElementById('messages-area');
  const b = el('div', 'bubble ' + (m.senderPhone === currentUser.phone ? 'out' : 'in'));
  if (m.senderPhone !== currentUser.phone) b.appendChild(el('div', 'bubble-sender', m.senderName));
  b.append(el('div', '', m.text), el('div', 'bubble-meta', m.time));
  area.appendChild(b);
  area.scrollTop = area.scrollHeight;
}

function sendMessage() {
  const inp = document.getElementById('msg-input');
  if (!activeChat || !inp.value.trim()) return;
  socket.emit('send_message', { chatId: activeChat.chatId, senderPhone: currentUser.phone, text: inp.value });
  inp.value = '';
}

// --- НОВОГОДНИЙ ИВЕНТ ---
function claimNewYearGift() {
  socket.emit('claim_new_year_gift', { phone: currentUser.phone });
}

socket.on('admin_abuse_started', (msg) => {
  toast(msg);
  document.body.classList.add('new-year');
  setTimeout(() => document.body.classList.remove('new-year'), 10000);
});

// --- ИГРЫ ---
function openWheelGame() {
  const h = el('div', '', '🎰 Колесо Фортуны');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const sub = el('div', '', 'Стоимость спина: 500 ⭐');
  sub.style.cssText = 'font-size:14px; color:var(--text-sec); margin-bottom:20px; text-align:center;';

  const wheelWrap = el('div');
  wheelWrap.id = 'fortune-wheel';
  wheelWrap.style.cssText = 'width: 200px; height: 200px; margin: 0 auto 20px; border-radius: 50%; border: 8px solid var(--accent); background: conic-gradient(#2ea6ff 0deg 45deg, #1d4ed8 45deg 90deg, #10b981 90deg 135deg, #ef4444 135deg 180deg, #f59e0b 180deg 225deg, #8b5cf6 225deg 270deg, #ec4899 270deg 315deg, #14b8a6 315deg 360deg); transition: transform 4s cubic-bezier(0.2, 0.8, 0.2, 1);';
  
  const btn = el('button', 'tg-btn', 'Крутить за 500 ⭐');
  btn.onclick = () => {
    if (currentUser.stars < 500) return toast('Недостаточно Stars!');
    btn.disabled = true; btn.textContent = 'Крутим...';
    wheelWrap.style.transform = `rotate(${360 * 5 + Math.random() * 360}deg)`;
    socket.emit('spin_wheel', { playerPhone: currentUser.phone });
  };

  showModal([h, sub, wheelWrap, btn]);
}

socket.on('wheel_result', () => {
  setTimeout(() => {
    const btn = document.querySelector('.modal-card button');
    if (btn) { btn.disabled = false; btn.textContent = 'Крутить за 500 ⭐'; }
  }, 4000);
});

function openSportsBet() {
  const h = el('div', '', '🏆 Ставки на спорт');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px;';
  const btn1 = el('button', 'tg-btn', '⚽ Реал - Барселона (х2)');
  btn1.style.marginBottom = '10px';
  btn1.onclick = () => {
    const amount = prompt('Сумма ставки?');
    if (amount) socket.emit('place_bet', { playerPhone: currentUser.phone, amount: Number(amount), match: 'Реал-Барса', coef: 2.0 });
    closeModal();
  };
  showModal([h, btn1]);
}

// --- АДМИНКА ---
function openAdminModal() {
  const pass = prompt('Введите пароль администратора:');
  if (pass !== 'misha777') return toast('Неверный пароль');
  
  const h = el('div', '', '👑 Админ-панель');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  
  const select = el('select', 'tg-input');
  select.innerHTML = '<option value="">Выберите пользователя...</option>';
  allUsers.forEach(u => {
    select.innerHTML += `<option value="${u.username}">${u.firstName} (@${u.username})</option>`;
  });

  const actions = el('div');
  actions.style.cssText = 'display: flex; flex-direction: column; gap: 8px; margin-top: 15px;';
  
  const btnBan = el('button', 'tg-btn', '🚫 Забанить');
  btnBan.style.background = '#ef4444';
  btnBan.onclick = () => {
    const reason = prompt('Причина:');
    if (reason && select.value) socket.emit('admin_ban', { adminPass: pass, targetUsername: select.value, reason });
  };

  const btnFreeze = el('button', 'tg-btn', '❄️ Заморозить');
  btnFreeze.style.background = '#3b82f6';
  btnFreeze.onclick = () => {
    if (!select.value) return;
    socket.emit('admin_freeze', { adminPass: pass, targetUsername: select.value, freeze: true });
  };

  const btnAbuse = el('button', 'tg-btn', '🚨 Админ-Абьюз');
  btnAbuse.style.background = '#f59e0b';
  btnAbuse.onclick = () => {
    socket.emit('admin_abuse', { adminPass: pass });
    closeModal();
  };

  actions.append(btnBan, btnFreeze, btnAbuse);
  showModal([h, select, actions]);
}

// --- МОДАЛКИ ---
function openAvatarPicker() {
  const h = el('div', '', 'Выберите аватарку');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  
  const grid = el('div');
  grid.style.cssText = 'display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;';
  
  const avatars = [
    'https://i.postimg.cc/NjTTpsvg/9b652fe11b2ccf7521b93408c0f85457.jpg',
    'https://i.postimg.cc/RZffXSxN/9fb22e6864d97e911556cdab466903a3.jpg',
    'https://i.postimg.cc/43gc0DXf/a9399d55b3dc77b7435cf5abaae8fb33.jpg',
    'https://i.postimg.cc/T3mmCdvY/c07998f6a8d1adec5d9af689d990f25f.jpg',
    'https://i.postimg.cc/rpk4HBqF/fb3384b6cb5396e267b6825d56db62f0.jpg'
  ];
  
  avatars.forEach(url => {
    const img = el('img');
    img.src = url;
    img.style.cssText = 'width: 80px; height: 80px; border-radius: 50%; object-fit: cover; cursor: pointer; border: 2px solid var(--border);';
    img.onclick = () => {
      socket.emit('update_profile', { phone: currentUser.phone, avatar: url });
      closeModal();
      toast('Аватарка обновлена!');
    };
    grid.appendChild(img);
  });
  
  showModal([h, grid]);
}

function openMarket() {
  const h = el('div', '', '🛒 Рынок NFT');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px;';
  const list = el('div');
  list.innerHTML = '<div style="color:var(--text-sec)">Рынок временно пуст</div>';
  showModal([h, list]);
}

function showModal(nodes) {
  const box = document.getElementById('modal-content');
  box.innerHTML = '';
  nodes.forEach(n => box.appendChild(n));
  document.getElementById('modal-backdrop').classList.remove('hidden');
}
function closeModal() { document.getElementById('modal-backdrop').classList.add('hidden'); }

function setTheme(theme) {
  document.body.className = theme === 'dark' ? '' : theme;
  localStorage.setItem('missgram_theme', theme);
}

function logout() {
  localStorage.removeItem('missgram_phone');
  document.cookie = "missgram_phone=; max-age=0; path=/";
  location.reload();
}

window.addEventListener('DOMContentLoaded', () => {
  let savedPhone = localStorage.getItem('missgram_phone');
  if (!savedPhone) {
    const match = document.cookie.match(new RegExp('(^| )missgram_phone=([^;]+)'));
    if (match) savedPhone = match[2];
  }
  if (savedPhone) socket.emit('auto_login', { phone: savedPhone });
});
