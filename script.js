const socket = io();
let currentUser = null;
let allChats = [];
let allUsers = [];
let activeChat = null;
let tempPhone = '';

const SHOP_ITEMS = [
  { name: 'Снеговик', emoji: '⛄', price: 500, image: 'https://i.postimg.cc/rpk4HBqF/fb3384b6cb5396e267b6825d56db62f0.jpg' },
  { name: 'Ёлка', emoji: '🎄', price: 1000, image: 'https://i.postimg.cc/NjTTpsvg/9b652fe11b2ccf7521b93408c0f85457.jpg' },
  { name: 'Подарок', emoji: '🎁', price: 2000, image: 'https://i.postimg.cc/RZffXSxN/9fb22e6864d97e911556cdab466903a3.jpg' },
  { name: 'Дед Мороз', emoji: '🎅', price: 5000, image: 'https://i.postimg.cc/43gc0DXf/a9399d55b3dc77b7435cf5abaae8fb33.jpg' }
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

function claimBattlePass() {
  socket.emit('claim_battle_pass', { phone: currentUser.phone });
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

function openWheelGame() {
  const h = el('div', '', '🎰 Колесо Фортуны');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const btn = el('button', 'tg-btn', 'Крутить за 500 ⭐');
  btn.onclick = () => { socket.emit('spin_wheel', { playerPhone: currentUser.phone }); closeModal(); };
  showModal([h, btn]);
}

function openSportsBet() {
  const h = el('div', '', '🏆 Ставки');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px;';
  const btn = el('button', 'tg-btn', 'Реал - Барса (х2)');
  btn.onclick = () => { 
    const amount = prompt('Сумма:');
    if (amount) socket.emit('place_bet', { playerPhone: currentUser.phone, amount: Number(amount), match: 'Реал-Барса', coef: 2.0 });
    closeModal();
  };
  showModal([h, btn]);
}

function openAdminModal() {
  const pass = prompt('Введите пароль администратора:');
  if (pass !== 'misha777') return toast('Неверный пароль');
  const h = el('div', '', '👑 Админ-панель');
  h.style.cssText = 'font-size:18px; font-weight:700; margin-bottom:14px; text-align:center;';
  const btn = el('button', 'tg-btn', '🚨 Админ-Абьюз');
  btn.style.background = '#ef4444';
  btn.onclick = () => { socket.emit('admin_abuse', { adminPass: pass }); closeModal(); };
  showModal([h, btn]);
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
