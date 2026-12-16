const socket = io();
let currentUser = null;
let allChats = [];
let allUsers = [];
let activeChat = null;
let tempPhone = '';

const SHOP_ITEMS = [
  { name: 'Снеговик 2027', emoji: '⛄', price: 500, image: 'https://i.postimg.cc/rpk4HBqF/fb3384b6cb5396e267b6825d56db62f0.jpg' },
  { name: 'Ёлка 2027', emoji: '🎄', price: 1000, image: 'https://i.postimg.cc/NjTTpsvg/9b652fe11b2ccf7521b93408c0f85457.jpg' },
  { name: 'Подарок 2027', emoji: '🎁', price: 2000, image: 'https://i.postimg.cc/RZffXSxN/9fb22e6864d97e911556cdab466903a3.jpg' },
  { name: 'Дед Мороз 2027', emoji: '🎅', price: 5000, image: 'https://i.postimg.cc/43gc0DXf/a9399d55b3dc77b7435cf5abaae8fb33.jpg' }
];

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
  socket.emit('verify_code', { phone: tempPhone, code: document.getElementById('inp-code').value, deviceId: navigator.userAgent });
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
  const badge = document.getElementById('prof-newyear-badge');
  if (currentUser.newYearBadge) badge.classList.remove('hidden');
  else badge.classList.add('hidden');
  renderChats();
  renderContacts();
  renderGifts();
}

function switchTab(tab) {
  const tabs = ['chats', 'contacts', 'settings', 'profile'];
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

function togglePhoneVisibility() {
  if (!currentUser) return;
  currentUser.hidePhone = !currentUser.hidePhone;
  updateUI();
  toast(currentUser.hidePhone ? 'Номер скрыт' : 'Номер виден всем');
}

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

// --- НОВОГОДНЕЕ ПОСЛАНИЕ ---
function openNewYearMessage() {
  const h = el('div', '', '📩 Послание от разработчика');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const text = el('div', '', 'Привет, я разработчик MissGram. В этом 2027 году я желаю тебе всего самого наилучшего: хорошей учёбы или работы, чтобы денег было много, и самое главное — чтобы все твои желания сбылись! 🎄🎅');
  text.style.cssText = 'font-size:15px; line-height:1.5; text-align:center; margin-bottom:20px;';
  const btn = el('button', 'tg-btn', 'Спасибо!');
  btn.onclick = closeModal;
  showModal([h, text, btn]);
}

// --- ИГРЫ ---
function openBattlePass() {
  const h = el('div', '', '🎁 Батл Пасс');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const btnClaim = el('button', 'tg-btn', '🎁 Забрать награду (1000 ⭐)');
  btnClaim.onclick = () => { socket.emit('claim_battle_pass', { phone: currentUser.phone }); closeModal(); };
  const btnBuy = el('button', 'tg-btn', '💎 Купить Премиум (10 000 ⭐)');
  btnBuy.style.background = '#8b5cf6';
  btnBuy.style.marginTop = '10px';
  btnBuy.onclick = () => { socket.emit('buy_battle_pass', { phone: currentUser.phone, premium: true }); closeModal(); };
  showModal([h, btnClaim, btnBuy]);
}

function openGuessNumber() {
  const h = el('div', '', '🔢 Угадай число');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const input = el('input', 'tg-input');
  input.placeholder = 'Число от 1 до 10';
  input.type = 'number';
  const btn = el('button', 'tg-btn', 'Угадать');
  btn.onclick = () => { socket.emit('guess_number', { phone: currentUser.phone, number: input.value }); closeModal(); };
  showModal([h, input, btn]);
}

function openContainer() {
  const h = el('div', '', '📦 Контейнеры');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const sub = el('div', '', 'Открой контейнер за 500 ⭐ и получи NFT!');
  sub.style.cssText = 'font-size:14px; color:var(--text-sec); margin-bottom:20px; text-align:center;';
  const btn = el('button', 'tg-btn', '📦 Открыть контейнер (500 ⭐)');
  btn.onclick = () => { socket.emit('open_container', { phone: currentUser.phone }); closeModal(); };
  showModal([h, sub, btn]);
}

function openDice() {
  const h = el('div', '', '🎲 Кости');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const sub = el('div', '', 'Бросок костей: ставка 50 ⭐');
  sub.style.cssText = 'font-size:14px; color:var(--text-sec); margin-bottom:20px; text-align:center;';
  const btn = el('button', 'tg-btn', '🎲 Бросить кости');
  btn.onclick = () => { socket.emit('play_dice', { phone: currentUser.phone }); closeModal(); };
  showModal([h, sub, btn]);
}

function openWheelGame() {
  const h = el('div', '', '🎰 Колесо Фортуны');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const btn = el('button', 'tg-btn', 'Крутить за 500 ⭐');
  btn.onclick = () => { socket.emit('spin_wheel', { playerPhone: currentUser.phone }); closeModal(); };
  showModal([h, btn]);
}

function openShop() {
  const h = el('div', '', '🛒 Магазин NFT');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px;';
  const list = el('div');
  list.style.cssText = 'display: grid; grid-template-columns: 1fr 1fr; gap: 10px;';
  SHOP_ITEMS.forEach(item => {
    const card = el('div');
    card.style.cssText = 'background: var(--bg-sec); border-radius: 16px; padding: 12px; text-align: center; cursor: pointer; border: 1px solid var(--border);';
    card.innerHTML = `<div style="font-size: 40px;">${item.emoji}</div><div style="font-size: 12px; margin-top: 5px;">${item.name}</div><div style="color: var(--accent); font-weight: bold; margin-top: 5px;">${item.price} ⭐</div>`;
    card.onclick = () => {
      socket.emit('buy_nft', { phone: currentUser.phone, itemName: item.name, itemEmoji: item.emoji, itemPrice: item.price, itemImage: item.image });
      closeModal();
    };
    list.appendChild(card);
  });
  showModal([h, list]);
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
  const inputStars = el('input', 'tg-input');
  inputStars.placeholder = 'Сколько Stars выдать?';
  inputStars.type = 'number';
  const inputTon = el('input', 'tg-input');
  inputTon.placeholder = 'Сколько TON выдать?';
  inputTon.type = 'number';
  const btnGive = el('button', 'tg-btn', '💰 Выдать Stars и TON');
  btnGive.style.background = '#2ea6ff';
  btnGive.onclick = () => {
    if (!select.value) return toast('Выберите пользователя');
    socket.emit('admin_give', { adminPass: pass, targetUsername: select.value, stars: Number(inputStars.value) || 0, ton: Number(inputTon.value) || 0 });
  };
  const btnFreeze = el('button', 'tg-btn', '❄️ Заморозить / Разморозить');
  btnFreeze.style.background = '#3b82f6';
  btnFreeze.onclick = () => {
    if (!select.value) return toast('Выберите пользователя');
    const freeze = confirm('Нажмите ОК для заморозки, Отмена — разморозить');
    socket.emit('admin_freeze', { adminPass: pass, targetUsername: select.value, freeze });
  };
  const btnBan = el('button', 'tg-btn', '🚫 Забанить навсегда');
  btnBan.style.background = '#ef4444';
  btnBan.onclick = () => {
    if (!select.value) return toast('Выберите пользователя');
    const reason = prompt('Причина бана:');
    if (reason) socket.emit('admin_ban', { adminPass: pass, targetUsername: select.value, reason });
  };
  const btnAbuse = el('button', 'tg-btn', '🚨 Админ-Абьюз (всем NFT)');
  btnAbuse.style.background = '#f59e0b';
  btnAbuse.onclick = () => { socket.emit('admin_abuse', { adminPass: pass }); closeModal(); };
  const btnMaint = el('button', 'tg-btn', '🛠 Режим обновления (Вкл/Выкл)');
  btnMaint.style.background = '#8b5cf6';
  btnMaint.onclick = () => { socket.emit('admin_toggle_maintenance', { adminPass: pass }); };
  actions.append(select, inputStars, inputTon, btnGive, btnFreeze, btnBan, btnAbuse, btnMaint);
  showModal([h, actions]);
}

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
