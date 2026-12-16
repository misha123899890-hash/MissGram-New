const CHANNELS = [
  { id: 'newyear', name: '🎄 С Новым 2027 годом!', avatar: '🎄', desc: 'главный праздничный канал' },
  { id: 'general', name: '💬 Общий 2027', avatar: '✈️', desc: 'основной чат' },
  { id: 'flood', name: '❄️ Флудилка 2027', avatar: '⛄', desc: 'стикеры и игры' }
];

const EMOJI_AVATARS = ['🎄', '🎅', '⛄', '🦌', '🐧', '🦊', '🐱', '🚀'];

// Хранилище аккаунтов по номерам телефона в localStorage (включая 2FA-пароль)
function loadAccountsDb() {
  try { return JSON.parse(localStorage.getItem('missgram_2027_accounts')) || {}; }
  catch (_) { return {}; }
}
function saveAccountsDb(db) {
  localStorage.setItem('missgram_2027_accounts', JSON.stringify(db));
}

let accountsDb = loadAccountsDb();
let activePhone = localStorage.getItem('missgram_2027_active_phone') || '';
let pendingCode = '';
let pendingPhone = '';

let profile = (activePhone && accountsDb[activePhone]) ? { ...accountsDb[activePhone] } : {
  userId: 'u_' + Math.random().toString(36).slice(2, 9),
  phone: '',
  name: '',
  username: 'user2027',
  avatar: '🎄',
  avatarType: 'emoji',
  badge: '🎄 С 2027 годом!',
  twoFactorPassword: '',
  isAdmin: false,
  openedDays: []
};

let adminPassValue = '';
let currentTab = 'all';
let currentChat = { type: 'room', id: 'newyear', title: '🎄 С Новым 2027 годом!', avatar: '🎄', avatarType: 'emoji', desc: 'главный праздничный канал • С 2027 годом!', targetSocket: null };
let onlineUsers = [];
let messagesMap = {
  newyear: [],
  general: [],
  flood: [],
  saved: JSON.parse(localStorage.getItem('missgram_2027_saved_msgs')) || [],
  dm: {}
};

let serverDay = new Date().getDate();
let replyItem = null;
let photoDraft = null;
let vanishMode = false;
let snowOn = true;
let soundOn = true;
let typingTimer = null;

const socket = typeof io !== 'undefined' ? io() : null;

// --- Таймер до 2027 года ---
function tick2027() {
  const diff = Math.max(0, new Date('2027-01-01T00:00:00') - new Date());
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const el = document.getElementById('nyTimer');
  if (el) el.textContent = `${d}д ${h}ч ${m}м`;
}
setInterval(tick2027, 15000);
tick2027();

// --- Снег ---
const sCanvas = document.getElementById('snowCanvas');
const sCtx = sCanvas.getContext('2d');
let snowArr = [];
function setupSnow() {
  sCanvas.width = window.innerWidth;
  sCanvas.height = window.innerHeight;
  snowArr = Array.from({ length: 55 }, () => ({
    x: Math.random() * sCanvas.width,
    y: Math.random() * sCanvas.height,
    r: Math.random() * 2.4 + 1,
    v: Math.random() * 0.85 + 0.35
  }));
}
window.addEventListener('resize', setupSnow);
setupSnow();

function drawSnowFrame() {
  sCtx.clearRect(0, 0, sCanvas.width, sCanvas.height);
  if (snowOn) {
    sCtx.fillStyle = 'rgba(255,255,255,0.7)';
    sCtx.beginPath();
    for (const f of snowArr) {
      sCtx.moveTo(f.x, f.y);
      sCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      f.y += f.v;
      f.x += Math.sin(f.y * 0.01) * 0.4;
      if (f.y > sCanvas.height) { f.y = -4; f.x = Math.random() * sCanvas.width; }
    }
    sCtx.fill();
  }
  requestAnimationFrame(drawSnowFrame);
}
drawSnowFrame();

// --- Пуш-уведомления (браузерные + экранные) ---
function showPush(title, text) {
  if (soundOn) {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.frequency.setValueAtTime(880, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1240, ac.currentTime + 0.12);
      g.gain.setValueAtTime(0.05, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.22);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + 0.22);
    } catch (_) {}
  }

  const banner = document.getElementById('pushBanner');
  document.getElementById('pushTitle').textContent = title;
  document.getElementById('pushText').textContent = text;
  banner.classList.remove('hidden');
  clearTimeout(banner._t);
  banner._t = setTimeout(() => banner.classList.add('hidden'), 7000);

  if (soundOn && 'Notification' in window) {
    if (Notification.permission === 'granted') {
      new Notification(title, { body: text });
    } else if (Notification.permission === 'default') {
      Notification.requestPermission().then(perm => {
        if (perm === 'granted') new Notification(title, { body: text });
      });
    }
  }
}

document.getElementById('closePushBtn').onclick = () => {
  document.getElementById('pushBanner').classList.add('hidden');
};

// --- Помощник рендера аватара (эмодзи или фото из галереи) ---
function renderAvatarHtml(av, type, imgClass = 'tg-av-img') {
  if (type === 'photo' && av) {
    return `<img src="${av}" class="${imgClass}" alt="аватар" />`;
  }
  return escapeHtml(av || '🎄');
}

function syncAvatarBox(el, av, type, imgClass = 'tg-av-img') {
  if (!el) return;
  if (type === 'photo' && av) {
    el.innerHTML = `<img src="${av}" class="${imgClass}" alt="аватар" />`;
  } else {
    el.textContent = av || '🎄';
  }
}

// Сжатие фото из галереи через Canvas
function readGalleryImage(file, maxSize, cb) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.width;
      let h = img.height;
      if (w > h && w > maxSize) { h = Math.round((h * maxSize) / w); w = maxSize; }
      else if (h > maxSize) { w = Math.round((w * maxSize) / h); h = maxSize; }
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      cb(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

// --- Авторизация по номеру телефона + SMS-код в пуше + 2FA ---
function showAuthStep(stepId, desc) {
  ['stepPhone', 'stepCode', 'step2FA', 'stepProfile'].forEach(id => {
    document.getElementById(id).classList.toggle('hidden', id !== stepId);
  });
  if (desc) document.getElementById('authStepDesc').textContent = desc;
}

document.getElementById('sendCodeBtn').onclick = () => {
  const rawPhone = document.getElementById('phoneInput').value.trim();
  if (!rawPhone) return document.getElementById('phoneInput').focus();
  pendingPhone = rawPhone;
  pendingCode = String(Math.floor(10000 + Math.random() * 90000));
  document.getElementById('phoneDisplay').textContent = pendingPhone;
  document.getElementById('codeErr').classList.add('hidden');
  showPush('📩 SMS от MissGram 2027', `Ваш код входа для ${pendingPhone}: ${pendingCode} • С Новым 2027 годом!`);
  showAuthStep('stepCode', 'Введите код из пришедшего пуш-уведомления');
};

document.getElementById('backToPhoneBtn').onclick = () => {
  showAuthStep('stepPhone', 'Введите номер телефона — код придёт в пуш-уведомлении');
};

document.getElementById('verifyCodeBtn').onclick = () => {
  const entered = document.getElementById('codeInput').value.trim();
  if (entered !== pendingCode) {
    document.getElementById('codeErr').classList.remove('hidden');
    return;
  }
  document.getElementById('codeErr').classList.add('hidden');

  const existing = accountsDb[pendingPhone];
  if (existing && existing.twoFactorPassword) {
    profile = { ...existing, phone: pendingPhone };
    document.getElementById('twoFaErr').classList.add('hidden');
    showAuthStep('step2FA', 'Подтвердите вход паролем 2FA');
  } else {
    profile = {
      userId: existing?.userId || ('u_' + Math.random().toString(36).slice(2, 9)),
      phone: pendingPhone,
      name: existing?.name || '',
      username: existing?.username || 'user2027',
      avatar: existing?.avatar || '🎄',
      avatarType: existing?.avatarType || 'emoji',
      badge: existing?.badge || '🎄 С 2027 годом!',
      twoFactorPassword: existing?.twoFactorPassword || '',
      isAdmin: Boolean(existing?.isAdmin),
      openedDays: existing?.openedDays || []
    };
    prepareProfileStep();
  }
};

document.getElementById('verify2FaBtn').onclick = () => {
  const pw = document.getElementById('twoFaLoginInput').value;
  if (pw !== profile.twoFactorPassword) {
    document.getElementById('twoFaErr').classList.remove('hidden');
    return;
  }
  document.getElementById('twoFaErr').classList.add('hidden');
  prepareProfileStep();
};

function prepareProfileStep() {
  document.getElementById('authNameInput').value = profile.name || '';
  document.getElementById('authUserInput').value = profile.username || 'user2027';
  syncAvatarBox(document.getElementById('authAvatarPreview'), profile.avatar, profile.avatarType);
  buildEmojiButtons('authEmojiRow', (av) => {
    profile.avatar = av;
    profile.avatarType = 'emoji';
    syncAvatarBox(document.getElementById('authAvatarPreview'), profile.avatar, profile.avatarType);
  });
  showAuthStep('stepProfile', 'Настройте аватар из галереи и профиль • С 2027 годом!');
}

function buildEmojiButtons(containerId, onPick) {
  const el = document.getElementById(containerId);
  el.innerHTML = EMOJI_AVATARS.map(av => `<button type="button" class="em-btn" data-e="${av}">${av}</button>`).join('');
  el.querySelectorAll('.em-btn').forEach(b => {
    b.onclick = () => onPick(b.dataset.e);
  });
}

document.getElementById('authGalleryInput').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  readGalleryImage(file, 220, (dataUrl) => {
    profile.avatar = dataUrl;
    profile.avatarType = 'photo';
    syncAvatarBox(document.getElementById('authAvatarPreview'), profile.avatar, 'photo');
  });
  e.target.value = '';
};

document.getElementById('clearGalleryAvBtn').onclick = () => {
  profile.avatar = '🎄';
  profile.avatarType = 'emoji';
  syncAvatarBox(document.getElementById('authAvatarPreview'), '🎄', 'emoji');
};

document.getElementById('finishAuthBtn').onclick = () => {
  const nm = document.getElementById('authNameInput').value.trim();
  if (!nm) return document.getElementById('authNameInput').focus();
  profile.name = nm;
  profile.username = document.getElementById('authUserInput').value.trim().replace(/^@/, '') || 'user2027';
  activePhone = profile.phone;
  accountsDb[activePhone] = { ...profile };
  saveAccountsDb(accountsDb);
  localStorage.setItem('missgram_2027_active_phone', activePhone);

  enterMainApp();
};

function enterMainApp() {
  document.getElementById('authModal').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');
  refreshDrawerUser();
  if (socket) socket.emit('join', profile);
  renderChatsList();
  renderFeed();
}

function refreshDrawerUser() {
  syncAvatarBox(document.getElementById('drawerAv'), profile.avatar, profile.avatarType);
  document.getElementById('drawerName').textContent = profile.name || 'Пользователь';
  document.getElementById('drawerPhone').textContent = `${profile.phone || ''} • @${profile.username || 'user2027'}`;
}

if (activePhone && accountsDb[activePhone] && accountsDb[activePhone].name) {
  profile = { ...accountsDb[activePhone] };
  enterMainApp();
}

// --- Меню, Подарки 2027, Настройки (Галерея, 2FA, Админка misha777) ---
const drawerOverlay = document.getElementById('drawerOverlay');
document.getElementById('menuBurgerBtn').onclick = () => {
  refreshDrawerUser();
  drawerOverlay.classList.remove('hidden');
};
drawerOverlay.onclick = (e) => { if (e.target === drawerOverlay) drawerOverlay.classList.add('hidden'); };

document.querySelectorAll('[data-close]').forEach(btn => {
  btn.onclick = () => document.getElementById(btn.dataset.close).classList.add('hidden');
});

document.getElementById('openSavedBtn').onclick = () => {
  drawerOverlay.classList.add('hidden');
  currentChat = { type: 'saved', id: 'saved', title: '🔖 Избранное', avatar: '🔖', avatarType: 'emoji', desc: 'сохранённые заметки', targetSocket: null };
  openChatPane();
};

document.getElementById('openGiftsBtn').onclick = () => {
  drawerOverlay.classList.add('hidden');
  openGifts();
};
document.getElementById('topGiftBtn').onclick = openGifts;

function openGifts() {
  const grid = document.getElementById('giftsGrid');
  grid.innerHTML = '';
  for (let d = 16; d <= 31; d++) {
    const done = (profile.openedDays || []).includes(d);
    const today = d === serverDay;
    const locked = d > serverDay;
    const tile = document.createElement('div');
    tile.className = `gift-tile ${done ? 'done' : ''} ${today ? 'today' : ''} ${locked ? 'locked' : ''}`;
    tile.innerHTML = `
      <div><b>${d} дек</b></div>
      <div style="font-size:1.4rem;margin:4px 0">${done ? '✅' : locked ? '🔒' : '🎁'}</div>
      <small>${done ? 'Открыто' : locked ? 'Скоро' : 'Забрать'}</small>
    `;
    if (!locked) {
      tile.onclick = () => { if (socket) socket.emit('claim_gift', d); };
    }
    grid.appendChild(tile);
  }
  document.getElementById('giftsModal').classList.remove('hidden');
}

document.getElementById('openSettingsBtn').onclick = () => {
  drawerOverlay.classList.add('hidden');
  document.getElementById('setNameInput').value = profile.name || '';
  syncAvatarBox(document.getElementById('setAvatarPreview'), profile.avatar, profile.avatarType);
  buildEmojiButtons('setEmojiRow', (av) => {
    profile.avatar = av;
    profile.avatarType = 'emoji';
    syncAvatarBox(document.getElementById('setAvatarPreview'), av, 'emoji');
  });
  document.getElementById('twoFaSetInput').value = profile.twoFactorPassword || '';
  document.getElementById('twoFaStatus').textContent = profile.twoFactorPassword
    ? '🔐 2FA включена для этого номера'
    : '🔓 2FA выключена';
  renderAdminOnlineList();
  document.getElementById('settingsModal').classList.remove('hidden');
};

document.getElementById('setGalleryInput').onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  readGalleryImage(file, 220, (dataUrl) => {
    profile.avatar = dataUrl;
    profile.avatarType = 'photo';
    syncAvatarBox(document.getElementById('setAvatarPreview'), dataUrl, 'photo');
  });
  e.target.value = '';
};

document.getElementById('saveSetProfileBtn').onclick = () => {
  const n = document.getElementById('setNameInput').value.trim();
  if (n) profile.name = n;
  persistCurrentAccount();
  if (socket) socket.emit('update_profile', profile);
  refreshDrawerUser();
  renderChatsList();
  document.getElementById('settingsModal').classList.add('hidden');
};

document.getElementById('save2FaBtn').onclick = () => {
  const pass = document.getElementById('twoFaSetInput').value;
  profile.twoFactorPassword = pass;
  persistCurrentAccount();
  if (socket) socket.emit('update_profile', { ...profile, twoFactorEnabled: Boolean(pass) });
  document.getElementById('twoFaStatus').textContent = pass
    ? '🔐 2FA успешно включена!'
    : '🔓 2FA отключена';
  showPush('🔐 Безопасность MissGram', pass ? 'Двухфакторная аутентификация включена!' : '2FA отключена.');
};

function persistCurrentAccount() {
  if (profile.phone) {
    accountsDb[profile.phone] = { ...profile };
    saveAccountsDb(accountsDb);
  }
}

document.getElementById('logoutBtn').onclick = () => {
  persistCurrentAccount();
  localStorage.removeItem('missgram_2027_active_phone');
  location.reload();
};

// --- Админ-панель (misha777) ---
document.getElementById('adminLoginBtn').onclick = () => {
  const pass = document.getElementById('adminPassField').value.trim();
  if (pass === 'misha777') {
    adminPassValue = pass;
    profile.isAdmin = true;
    profile.badge = '👑 Создатель 2027';
    persistCurrentAccount();
    document.getElementById('adminErrBox').classList.add('hidden');
    document.getElementById('adminLockBox').classList.add('hidden');
    document.getElementById('adminPanelBox').classList.remove('hidden');
    if (socket) {
      socket.emit('admin_auth', pass);
      socket.emit('update_profile', profile);
    }
    renderAdminOnlineList();
  } else {
    document.getElementById('adminErrBox').classList.remove('hidden');
  }
};

document.getElementById('adminAnnounceBtn').onclick = () => {
  const txt = document.getElementById('adminAnnounceField').value.trim();
  if (socket && txt) socket.emit('admin_action', { password: adminPassValue, action: 'announce', payload: txt });
};

document.getElementById('adminPinBtn').onclick = () => {
  const txt = document.getElementById('adminPinField').value.trim();
  if (socket && txt) socket.emit('admin_action', { password: adminPassValue, action: 'set_pin', payload: txt });
};

document.getElementById('adminGiftAllBtn').onclick = () => {
  if (socket) socket.emit('admin_action', { password: adminPassValue, action: 'gift_all' });
};

document.getElementById('adminClearNyBtn').onclick = () => {
  if (socket) socket.emit('admin_action', { password: adminPassValue, action: 'clear_room', payload: 'newyear' });
};

function renderAdminOnlineList() {
  const box = document.getElementById('adminUsersBox');
  if (!box) return;
  box.innerHTML = '';
  onlineUsers.forEach(u => {
    const div = document.createElement('div');
    div.className = 'admin-u-item';
    div.innerHTML = `
      <span><b>${escapeHtml(u.name)}</b> <small>${escapeHtml(u.phone || '')}</small></span>
      ${u.socketId !== socket?.id ? `<button type="button" class="tg-btn-gray" onclick="kickPeer('${u.socketId}')">Кик</button>` : '<small>Вы</small>'}
    `;
    box.appendChild(div);
  });
}

window.kickPeer = (sid) => {
  if (socket) socket.emit('admin_action', { password: adminPassValue, action: 'kick_user', payload: sid });
};

// --- Вкладки и список чатов ---
document.querySelectorAll('.tg-tab').forEach(t => {
  t.onclick = () => {
    document.querySelectorAll('.tg-tab').forEach(x => x.classList.remove('active'));
    t.classList.add('active');
    currentTab = t.dataset.tab;
    renderChatsList();
  };
});

document.getElementById('searchBox').oninput = renderChatsList;

function previewLast(arr) {
  if (!arr || !arr.length) return { sub: '', time: '' };
  const m = arr[arr.length - 1];
  return {
    sub: m.sticker ? `Стикер ${m.sticker}` : (m.text || (m.image ? '📷 Фото' : '🎤 Голосовое')),
    time: m.time || ''
  };
}

function renderChatsList() {
  const q = document.getElementById('searchBox').value.trim().toLowerCase();
  const listEl = document.getElementById('chatsList');
  listEl.innerHTML = '';

  if (currentTab === 'all' && (!q || 'избранное'.includes(q))) {
    const last = previewLast(messagesMap.saved);
    const row = document.createElement('div');
    row.className = `chat-row ${currentChat.type === 'saved' ? 'active' : ''}`;
    row.innerHTML = `
      <div class="tg-av-md" style="background:#3390ec;color:#fff">🔖</div>
      <div class="c-body">
        <div class="c-top"><span class="c-name">Избранное</span><span class="c-time">${last.time}</span></div>
        <div class="c-sub">${escapeHtml(last.sub || 'Личные заметки • С 2027 годом!')}</div>
      </div>
    `;
    row.onclick = () => {
      currentChat = { type: 'saved', id: 'saved', title: '🔖 Избранное', avatar: '🔖', avatarType: 'emoji', desc: 'личные заметки', targetSocket: null };
      openChatPane();
    };
    listEl.appendChild(row);
  }

  if (currentTab === 'all' || currentTab === 'channels') {
    CHANNELS.filter(c => !q || c.name.toLowerCase().includes(q)).forEach(ch => {
      const last = previewLast(messagesMap[ch.id]);
      const row = document.createElement('div');
      row.className = `chat-row ${currentChat.type === 'room' && currentChat.id === ch.id ? 'active' : ''}`;
      row.innerHTML = `
        <div class="tg-av-md">${escapeHtml(ch.avatar)}</div>
        <div class="c-body">
          <div class="c-top"><span class="c-name">${escapeHtml(ch.name)}</span><span class="c-time">${last.time}</span></div>
          <div class="c-sub">${escapeHtml(last.sub || ch.desc)}</div>
        </div>
      `;
      row.onclick = () => {
        currentChat = { type: 'room', id: ch.id, title: ch.name, avatar: ch.avatar, avatarType: 'emoji', des
