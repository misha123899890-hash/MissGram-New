document.addEventListener('DOMContentLoaded', () => {
  const BAN_TEXT = 'Ваш аккаунт был заблокирован администрацией MissGram по причине нарушений правил платформы';
  const THEMES = ['newyear', 'dark', 'light', 'gold', 'green', 'pink'];
  const EMOJIS = ['🎅', '🎄', '⛄', '🦌', '🐧', '🦊', '🐱', '🚀'];

  const CHANNELS = [
    { id: 'newyear', name: '🎄 С Новым 2027 годом!', avatar: '🎅', desc: 'главный новогодний канал' },
    { id: 'general', name: '💬 Общий 2027', avatar: '✈️', desc: 'основной чат' },
    { id: 'flood', name: '❄️ Флудилка 2027', avatar: '⛄', desc: 'стикеры и мини-игры' }
  ];

  // Полный список 97 NFT + Новогодние NFT 2027
  const ALL_NFTS = [
    // Новогодние NFT 2027
    'Снежинка 2027', 'Новогодняя Мандаринка', 'Горячий Какао', 'Рождественский Колокольчик',
    'Золотой Снеговик', 'Носок с Подарками', 'Имбирный Пряник', 'Варежки Санты',
    'Северный Олень', 'Кристальная Ёлка 2027', 'Салют 2027', 'Бокалы Шампанского',
    'Санта Клаус 2027', 'Корона Снежной Королевы', 'Ледяной Бриллиант 2027', 'Символ 2027 (VIP)',
    // Основной список NFT
    'Algorithm Cup', 'Artisan Brick', 'Astral Shard', 'Bling Binky', 'Bonded Ring',
    'Bow Tie', 'Candy Cane', 'Chill Flame', 'Clover Pin', 'Coconut', 'Coffin',
    'Cookie Heart', 'Crystal Ball', 'Cupid Charm', 'Desk Calendar', 'Diamond Ring',
    "Durov's Cap", "Durov's Coat", "Durov's Figurine", "Durov's Glasses", "Durov's Sunglasses",
    'Easter Egg', 'Electric Skull', 'Eternal Rose', 'Evil Eye', 'Faith Amulet',
    'Fine Pen', 'Flying Broom', 'Fresh Socks', 'Gem Signet', 'Genie Lamp',
    'Happy Brownie', 'Heart Locket', 'Heroic Helmet', 'Hoarse Horse', 'Homemade Cake',
    'Ice Cream', 'Ice Cream Cone', 'Ice Cream Scoops', 'Input Key', 'Instant Ramen',
    'Intelligence Cup', 'Ion Gem', 'Ionic Dryer', 'Jelly Bunny', 'Jolly Chimp',
    'Joyful Bundle', "Khabib's Papakha", 'Kissed Frog', 'Liberty Figure', 'Lol Pop',
    'Loot Bag', 'Love Candle', 'Love Potion', 'Low Rider', 'Lunar Snake',
    'Lush Bouquet', 'Mad Pumpkin', 'Magic Potion', 'Mighty Arm', 'Mini Oscar',
    'Mirage Lamp', 'Money Pot', 'Mood Pack', 'Moon Pendant', 'Mousse Cake',
    'Myth Mask', 'Nail Bracelet', 'Neko Helmet', "New Year's Bear", 'Party Sparkler',
    'Perfume Bottle', 'Pet Snake', 'Pink Bear', 'Plush Pepe', 'Polar Bear',
    'Pool Float', 'Precious Peach', 'Pretty Posy', 'Rare Bird', 'Record Player',
    'Red Star', 'Resistance Dog', 'Restless Jar', 'Roses', 'Sakura Flower',
    'Sandcastle', 'Santa Hat', 'Scared Cat', 'Sharp Tongue', 'Signet Ring',
    'Skull Flower', 'Sky Stilettos', 'Sleigh Bell', 'Snake Box', 'Snoop Cigar',
    'Snoop Dogg', 'Snow Globe', 'Snow Mittens', 'Spiced Wine'
  ];

  const nftSel = document.getElementById('adminNftSelect');
  if (nftSel) {
    nftSel.innerHTML = `<option value="">— Без NFT —</option>` +
      ALL_NFTS.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
  }

  function safeRead(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (_) { return fallback; }
  }
  function safeWrite(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  let accounts = safeRead('mg27_accounts', {});
  let activePhone = '';
  try { activePhone = localStorage.getItem('mg27_phone') || ''; } catch (_) {}
  let savedTheme = 'newyear';
  try { savedTheme = localStorage.getItem('mg27_theme') || 'newyear'; } catch (_) {}

  let generatedCode = '';
  let inputPhone = '';
  let adminPass = '';
  let tabMode = 'all';
  let onlinePeers = [];
  let serverDay = new Date().getDate();

  let profile = (activePhone && accounts[activePhone]) ? { ...accounts[activePhone] } : {
    userId: 'u_' + Math.random().toString(36).slice(2, 9),
    phone: '',
    name: '',
    username: 'user2027',
    avatar: '🎅',
    avatarType: 'emoji',
    badge: '🎄 С 2027 годом!',
    stars: 0,
    ton: 0,
    nfts: [],
    verified: false,
    isBanned: false,
    twoFaPass: '',
    isAdmin: false,
    openedDays: []
  };

  let activeChat = {
    type: 'room',
    id: 'newyear',
    title: '🎄 С Новым 2027 годом!',
    avatar: '🎅',
    avatarType: 'emoji',
    desc: 'главный новогодний канал',
    targetSocket: null
  };

  let msgsStore = {
    newyear: [],
    general: [],
    flood: [],
    saved: safeRead('mg27_saved', []),
    dm: {}
  };

  let replyDraft = null;
  let photoDraft = null;
  let vanishOn = false;
  let snowOn = true;
  let soundOn = true;
  let typingTimer = null;

  const socket = (typeof io === 'function') ? io() : null;

  // --- Темы оформления ---
  function applyTheme(themeName) {
    const t = THEMES.includes(themeName) ? themeName : 'newyear';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('mg27_theme', t); } catch (_) {}
    document.querySelectorAll('[data-set-theme]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.setTheme === t);
    });
  }
  applyTheme(savedTheme);

  document.querySelectorAll('[data-set-theme]').forEach(btn => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme));
  });

  document.getElementById('themeQuickBtn').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'newyear';
    const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
    applyTheme(next);
  });

  // --- Таймер 2027 ---
  function updateNYTimer() {
    const diff = Math.max(0, new Date('2027-01-01T00:00:00') - new Date());
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const el = document.getElementById('timer2027');
    if (el) el.textContent = `${d}д ${h}ч ${m}м`;
  }
  updateNYTimer();
  setInterval(updateNYTimer, 15000);

  // --- Снег ---
  const sCanvas = document.getElementById('snowCanvas');
  const sCtx = sCanvas ? sCanvas.getContext('2d') : null;
  let flakes = [];
  function initSnow() {
    if (!sCanvas) return;
    sCanvas.width = window.innerWidth;
    sCanvas.height = window.innerHeight;
    flakes = Array.from({ length: 60 }, () => ({
      x: Math.random() * sCanvas.width,
      y: Math.random() * sCanvas.height,
      r: Math.random() * 2.4 + 1,
      v: Math.random() * 0.8 + 0.35
    }));
  }
  window.addEventListener('resize', initSnow);
  initSnow();
  (function loopSnow() {
    if (sCtx && sCanvas) {
      sCtx.clearRect(0, 0, sCanvas.width, sCanvas.height);
      const isNY = document.documentElement.getAttribute('data-theme') === 'newyear';
      if (snowOn && isNY) {
        sCtx.fillStyle = 'rgba(255,255,255,0.75)';
        sCtx.beginPath();
        for (const f of flakes) {
          sCtx.moveTo(f.x, f.y);
          sCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          f.y += f.v;
          f.x += Math.sin(f.y * 0.01) * 0.4;
          if (f.y > sCanvas.height) { f.y = -4; f.x = Math.random() * sCanvas.width; }
        }
        sCtx.fill();
      }
    }
    requestAnimationFrame(loopSnow);
  })();

  // --- Пуш-уведомление + звук ---
  function triggerPush(title, bodyText) {
    if (soundOn) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          const ac = new AC();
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
        }
      } catch (_) {}
    }

    const banner = document.getElementById('pushBanner');
    document.getElementById('pushTitle').textContent = title;
    document.getElementById('pushBody').textContent = bodyText;
    banner.classList.remove('hidden');
    clearTimeout(banner._t);
    banner._t = setTimeout(() => banner.classList.add('hidden'), 8000);

    if (soundOn && 'Notification' in window) {
      try {
        if (Notification.permission === 'granted') {
          new Notification(title, { body: bodyText });
        } else if (Notification.permission === 'default') {
          Notification.requestPermission().then(p => {
            if (p === 'granted') new Notification(title, { body: bodyText });
          }).catch(() => {});
        }
      } catch (_) {}
    }
  }

  document.getElementById('pushCloseBtn').addEventListener('click', () => {
    document.getElementById('pushBanner').classList.add('hidden');
  });

  // --- Красный самолётик верификации ---
  function verifiedIcon(isVerified) {
    return isVerified ? '<span class="red-plane" title="Этот аккаунт верефицирован компанией MissGram">✈</span>' : '';
  }

  function avMarkup(av, type) {
    if (type === 'photo' && av) return `<img src="${av}" class="av-img" alt="av" />`;
    return esc(av || '🎅');
  }

  function paintAvBox(el, av, type) {
    if (!el) return;
    if (type === 'photo' && av) el.innerHTML = `<img src="${av}" class="av-img" alt="av" />`;
    else el.textContent = av || '🎅';
  }

  function resizeGalleryPhoto(file, maxDim, done) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        let w = img.width || 120;
        let h = img.height || 120;
        if (w > h && w > maxDim) { h = Math.round((h * maxDim) / w); w = maxDim; }
        else if (h > maxDim) { w = Math.round((w * maxDim) / h); h = maxDim; }
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        done(c.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function showBanOverlay(text) {
    document.getElementById('banText').textContent = text || BAN_TEXT;
    document.getElementById('banScreen').classList.remove('hidden');
  }

  // --- Шаги входа по номеру + SMS-код в пуше + 2FA ---
  function switchAuthStep(activeId, subText) {
    ['authStepPhone', 'authStepCode', 'authStep2FA', 'authStepProfile'].forEach(id => {
      document.getElementById(id).classList.toggle('hidden', id !== activeId);
    });
    if (subText) document.getElementById('authSubtitle').textContent = subText;
  }

  document.getElementById('getCodeBtn').addEventListener('click', () => {
    const ph = (document.getElementById('phoneInput').value || '').trim() || '+7 999 202-70-27';
    inputPhone = ph;
    generatedCode = String(Math.floor(10000 + Math.random() * 90000));
    document.getElementById('phoneShown').textContent = ph;
    document.getElementById('codeInput').value = '';
    document.getElementById('codeError').classList.add('hidden');
    switchAuthStep('authStepCode', 'Введите 5-значный код из пуш-уведомления');
    triggerPush('📩 SMS от MissGram 2027', `Код для ${ph}: ${generatedCode} • С Новым 2027 годом!`);
  });

  document.getElementById('changePhoneBtn').addEventListener('click', () => {
    switchAuthStep('authStepPhone', 'Введите любой номер телефона — код придёт в пуше');
  });

  document.getElementById('checkCodeBtn').addEventListener('click', () => {
    const val = (document.getElementById('codeInput').value || '').trim();
    if (val !== generatedCode) {
      document.getElementById('codeError').classList.remove('hidden');
      return;
    }
    document.getElementById('codeError').classList.add('hidden');

    const saved = accounts[inputPhone];
    if (saved && saved.twoFaPass) {
      profile = { ...saved, phone: inputPhone };
      document.getElementById('twoFaInput').value = '';
      document.getElementById('twoFaError').classList.add('hidden');
      switchAuthStep('authStep2FA', 'Введите облачный пароль 2FA');
    } else {
      profile = {
        userId: saved?.userId || ('u_' + Math.random().toString(36).slice(2, 9)),
        phone: inputPhone,
        name: saved?.name || '',
        username: saved?.username || 'user2027',
        avatar: saved?.avatar || '🎅',
        avatarType: saved?.avatarType || 'emoji',
        badge: saved?.badge || '🎄 С 2027 годом!',
        stars: Number(saved?.stars) || 0,
        ton: Number(saved?.ton) || 0,
        nfts: Array.isArray(saved?.nfts) ? saved.nfts : [],
        verified: Boolean(saved?.verified),
        isBanned: Boolean(saved?.isBanned),
        twoFaPass: saved?.twoFaPass || '',
        isAdmin: Boolean(saved?.isAdmin),
        openedDays: saved?.openedDays || []
      };
      openProfileStep();
    }
  });

  document.getElementById('check2FaBtn').addEventListener('click', () => {
    if ((document.getElementById('twoFaInput').value || '') !== profile.twoFaPass) {
      document.getElementById('twoFaError').classList.remove('hidden');
      return;
    }
    document.getElementById('twoFaError').classList.add('hidden');
    openProfileStep();
  });

  function renderEmojiRow(elId, onPick) {
    const box = document.getElementById(elId);
    if (!box) return;
    box.innerHTML = EMOJIS.map(e => `<button type="button" class="em-chip" data-em="${e}">${e}</button>`).join('');
    box.querySelectorAll('.em-chip').forEach(b => b.addEventListener('click', () => onPick(b.dataset.em)));
  }

  function openProfileStep() {
    document.getElementById('nameInput').value = profile.name || '';
    document.getElementById('userInput').value = profile.username || 'user2027';
    paintAvBox(document.getElementById('authAvBox'), profile.avatar, profile.avatarType);
    renderEmojiRow('authEmojiList', (em) => {
      profile.avatar = em;
      profile.avatarType = 'emoji';
      paintAvBox(document.getElementById('authAvBox'), em, 'emoji');
    });
    switchAuthStep('authStepProfile', 'Выберите аватар из галереи и имя • С 2027 годом!');
  }

  document.getElementById('authGalleryFile').addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    resizeGalleryPhoto(f, 220, (url) => {
      profile.avatar = url;
      profile.avatarType = 'photo';
      paintAvBox(document.getElementById('authAvBox'), url, 'photo');
    });
    e.target.value = '';
  });

  document.getElementById('authResetAvBtn').addEventListener('click', () => {
    profile.avatar = '🎅';
    profile.avatarType = 'emoji';
    paintAvBox(document.getElementById('authAvBox'), '🎅', 'emoji');
  });

  document.getElementById('enterAppBtn').addEventListener('click', () => {
    const nm = (document.getElementById('nameInput').value || '').trim();
    if (!nm) return document.getElementById('nameInput').focus();
    profile.name = nm;
    profile.username = (document.getElementById('userInput').value || 'user2027').trim().replace(/^@/, '') || 'user2027';
    persistProfile();
    try { localStorage.setItem('mg27_phone', profile.phone); } catch (_) {}
    launchApp();
  });

  function persistProfile() {
    if (profile.phone) {
      accounts[profile.phone] = { ...profile };
      safeWrite('mg27_accounts', accounts);
    }
    paintAvBox(document.getElementById('drawerAv'), profile.avatar, profile.avatarType);
    document.getElementById('drawerName').innerHTML = `${esc(profile.name || 'Гость')} ${verifiedIcon(profile.verified)}`;
    document.getElementById('drawerVerifyText').classList.toggle('hidden', !profile.verified);
    document.getElementById('setVerifyBox').classList.toggle('hidden', !profile.verified);
    document.getElementById('drawerPhone').textContent = `${profile.phone || ''} • @${profile.username || 'user2027'}`;
    document.getElementById('drawerStars').textContent = profile.stars || 0;
    document.getElementById('drawerTon').textContent = profile.ton || 0;
    document.getElementById('drawerNftCount').textContent = (profile.nfts || []).length;
    document.getElementById('modalStars').textContent = profile.stars || 0;
    document.getElementById('modalTon').textContent = profile.ton || 0;
    document.getElementById('myNftCountLabel').textContent = (profile.nfts || []).length;
  }

  function launchApp() {
    document.getElementById('authModal').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');
    persistProfile();
    if (profile.isBanned) showBanOverlay(BAN_TEXT);
    if (socket) socket.emit('join', profile);
    renderChats();
    renderMessages();
  }

  if (activePhone && accounts[activePhone] && accounts[activePhone].name) {
    profile = { ...accounts[activePhone] };
    launchApp();
  }

  // --- Меню, Подарки/NFT, Настройки, Админка ---
  const drawerModal = document.getElementById('drawerModal');
  document.getElementById('burgerBtn').addEventListener('click', () => {
    persistProfile();
    drawerModal.classList.remove('hidden');
  });
  drawerModal.addEventListener('click', (e) => {
    if (e.target === drawerModal) drawerModal.classList.add('hidden');
  });

  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal).classList.add('hidden');
    });
  });

  document.getElementById('goSavedBtn').addEventListener('click', () => {
    drawerModal.classList.add('hidden');
    activeChat = { type: 'saved', id: 'saved', title: '🔖 Избранное', avatar: '🔖', avatarType: 'emoji', desc: 'личные заметки', targetSocket: null };
    selectChat();
  });

  document.getElementById('fireworksBtn').addEventListener('click', () => {
    drawerModal.classList.add('hidden');
    if (socket) socket.emit('launch_fireworks');
  });

  function showGiftsModal() {
    persistProfile();
    const grid = document.getElementById('giftsGrid');
    grid.innerHTML = '';
    for (let d = 16; d <= 31; d++) {
      const done = (profile.openedDays || []).includes(d);
      const today = d === serverDay;
      const locked = d > serverDay;
      const tile = document.createElement('div');
      tile.className = `g-tile ${done ? 'done' : ''} ${today ? 'today' : ''} ${locked ? 'locked' : ''}`;
      tile.innerHTML = `<div><b>${d} дек</b></div><div style="font-size:1.35rem;margin:3px 0">${done ? '✅' : locked ? '🔒' : '🎁'}</div><small>${done ? 'Открыто' : locked ? 'Скоро' : 'Забрать'}</small>`;
      if (!locked) tile.addEventListener('click', () => { if (socket) socket.emit('claim_gift', d); });
      grid.appendChild(tile);
    }

    const nftWrap = document.getElementById('myNftsList');
    const list = profile.nfts || [];
    nftWrap.innerHTML = list.length
      ? list.map(n => `<span class="nft-chip">💎 ${esc(n)}</span>`).join('')
      : '<small style="color:var(--mut)">Пока нет NFT. Открывайте подарки 2027 или попросите админа!</small>';

    document.getElementById('giftsModal').classList.remove('hidden');
  }

  document.getElementById('goNftBtn').addEventListener('click', () => { drawerModal.classList.add('hidden'); showGiftsModal(); });
  document.getElementById('headGiftsBtn').addEventListener('click', showGiftsModal);

  document.getElementById('goSettingsBtn').addEventListener('click', () => {
    drawerModal.classList.add('hidden');
    document.getElementById('setNameInp').value = profile.name || '';
    paintAvBox(document.getElementById('setAvBox'), profile.avatar, profile.avatarType);
    renderEmojiRow('setEmojiList', (em) => {
      profile.avatar = em;
      profile.avatarType = 'emoji';
      paintAvBox(document.getElementById('setAvBox'), em, 'emoji');
    });
    document.getElementById('set2FaInp').value = profile.twoFaPass || '';
    document.getElementById('twoFaInfo').textContent = profile.twoFaPass ? '🔐 2FA включена' : '🔓 2FA выключена';
    persistProfile();
    renderAdminUsers();
    document.getElementById('settingsModal').classList.remove('hidden');
  });

  document.getElementById('setGalleryFile').addEventListener('change', (e) => {
    const f = e.target.fil
