const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  maxHttpBufferSize: 15 * 1024 * 1024
});

app.use(express.static(path.join(__dirname)));

app.get('/health', (_req, res) => {
  res.status(200).send('OK');
});

const ADMIN_PASS = 'misha777';
const BAN_TEXT = 'Ваш аккаунт был заблокирован администрацией MissGram по причине нарушений правил платформы';

const users = new Map();
const bannedIds = new Set();

const roomHistory = {
  newyear: [
    {
      id: 'init_ny_2027',
      senderId: 'system',
      senderName: 'MissGram 2027',
      senderAvatar: '🎅',
      senderAvatarType: 'emoji',
      senderBadge: '🎄 С Новым 2027 годом!',
      senderVerified: true,
      room: 'newyear',
      text: '🎄 С Новым 2027 годом! Добро пожаловать в мега-обновление MissGram: 6 тем оформления, вход по номеру с пуш-кодом и 2FA, аватарки из галереи, Звёзды (⭐), TON (💎), верификация и огромная коллекция NFT!',
      time: '00:01',
      reactions: { '🎄': ['sys'], '⭐': ['sys'] }
    }
  ],
  general: [],
  flood: []
};

let pinnedBannerText = '🎄 С Новым 2027 годом! Открывай подарки, меняй темы и собирай NFT!';
const MAX_MSGS = 120;

const GIFTS_BY_DAY = {
  16: { title: 'Снежинка 2027', type: 'nft', value: 'Снежинка 2027', stars: 25 },
  17: { title: 'Новогодняя Мандаринка', type: 'nft', value: 'Новогодняя Мандаринка', stars: 30 },
  18: { title: 'Горячий Какао', type: 'nft', value: 'Горячий Какао', stars: 35 },
  19: { title: 'Рождественский Колокольчик', type: 'nft', value: 'Рождественский Колокольчик', stars: 40 },
  20: { title: 'Золотой Снеговик', type: 'nft', value: 'Золотой Снеговик', stars: 50 },
  21: { title: 'Носок с Подарками', type: 'nft', value: 'Носок с Подарками', stars: 50 },
  22: { title: 'Имбирный Пряник', type: 'nft', value: 'Имбирный Пряник', stars: 60 },
  23: { title: 'Варежки Санты', type: 'nft', value: 'Варежки Санты', stars: 60 },
  24: { title: 'Северный Олень', type: 'nft', value: 'Северный Олень', stars: 75 },
  25: { title: 'Кристальная Ёлка 2027', type: 'nft', value: 'Кристальная Ёлка 2027', stars: 80 },
  26: { title: 'Салют 2027', type: 'nft', value: 'Салют 2027', stars: 90 },
  27: { title: 'Бокалы Шампанского', type: 'nft', value: 'Бокалы Шампанского', stars: 100 },
  28: { title: 'Санта Клаус 2027', type: 'nft', value: 'Санта Клаус 2027', stars: 120 },
  29: { title: 'Корона Снежной Королевы', type: 'nft', value: 'Корона Снежной Королевы', stars: 150 },
  30: { title: 'Ледяной Бриллиант 2027', type: 'nft', value: 'Ледяной Бриллиант 2027', stars: 200 },
  31: { title: 'Символ 2027 (VIP)', type: 'nft', value: 'Символ 2027 (VIP)', stars: 500 }
};

function emitOnlineUsers() {
  io.emit('users_update', Array.from(users.values()));
}

function findUserSocketsByUserId(userId) {
  const result = [];
  for (const [sid, u] of users.entries()) {
    if (u.userId === userId || u.phone === userId) {
      result.push({ sid, u });
    }
  }
  return result;
}

io.on('connection', (socket) => {
  socket.on('join', (u) => {
    if (!u) return;
    const userId = String(u.userId || socket.id);
    const phone = String(u.phone || '').slice(0, 24);
    const isBanned = bannedIds.has(userId) || (phone && bannedIds.has(phone)) || Boolean(u.isBanned);

    const record = {
      socketId: socket.id,
      userId,
      phone,
      name: String(u.name || 'Гость 2027').slice(0, 24),
      username: String(u.username || 'user2027').slice(0, 20),
      avatar: String(u.avatar || '🎅'),
      avatarType: u.avatarType === 'photo' ? 'photo' : 'emoji',
      badge: String(u.badge || '🎄 С 2027 годом!'),
      stars: Number(u.stars) || 0,
      ton: Number(u.ton) || 0,
      nfts: Array.isArray(u.nfts) ? u.nfts : [],
      verified: Boolean(u.verified),
      isAdmin: Boolean(u.isAdmin),
      isBanned
    };

    users.set(socket.id, record);

    if (isBanned) {
      socket.emit('account_banned', { text: BAN_TEXT });
    }

    socket.emit('init_data', {
      history: roomHistory,
      pinnedBannerText,
      serverDay: new Date().getDate()
    });
    emitOnlineUsers();
  });

  socket.on('update_profile', (u) => {
    const cur = users.get(socket.id);
    if (!cur || !u) return;
    if (u.name) cur.name = String(u.name).slice(0, 24);
    if (u.username) cur.username = String(u.username).slice(0, 20);
    if (u.avatar) cur.avatar = String(u.avatar);
    if (u.avatarType) cur.avatarType = u.avatarType === 'photo' ? 'photo' : 'emoji';
    if (typeof u.badge === 'string') cur.badge = u.badge;
    if (typeof u.stars === 'number') cur.stars = u.stars;
    if (typeof u.ton === 'number') cur.ton = u.ton;
    if (Array.isArray(u.nfts)) cur.nfts = u.nfts;
    if (typeof u.verified === 'boolean') cur.verified = u.verified;
    if (typeof u.isAdmin === 'boolean') cur.isAdmin = u.isAdmin;
    users.set(socket.id, cur);
    emitOnlineUsers();
  });

  socket.on('claim_gift', (day) => {
    const d = Number(day);
    const gift = GIFTS_BY_DAY[d] || { title: `Снежинка 2027 #${d}`, type: 'nft', value: 'Снежинка 2027', stars: 25 };
    socket.emit('gift_claimed', { day: d, gift });
  });

  socket.on('send_message', (data) => {
    const sender = users.get(socket.id);
    if (!sender || !data || sender.isBanned) return;

    const msg = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      senderId: sender.userId,
      senderSocket: socket.id,
      senderName: sender.name,
      senderAvatar: sender.avatar,
      senderAvatarType: sender.avatarType,
      senderBadge: sender.badge,
      senderVerified: sender.verified,
      room: data.room,
      targetSocket: data.targetSocket || null,
      text: String(data.text || '').slice(0, 3000),
      sticker: data.sticker || null,
      image: data.image || null,
      audio: data.audio || null,
      replyTo: data.replyTo || null,
      selfDestruct: Boolean(data.selfDestruct),
      time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      reactions: {}
    };

    if (msg.room === 'dm' && msg.targetSocket) {
      io.to(msg.targetSocket).emit('new_message', msg);
      socket.emit('new_message', msg);
    } else if (roomHistory[msg.room]) {
      roomHistory[msg.room].push(msg);
      if (roomHistory[msg.room].length > MAX_MSGS) roomHistory[msg.room].shift();
      io.emit('new_message', msg);
    }
  });

  socket.on('toggle_reaction', ({ msgId, room, emoji, targetSocket }) => {
    const user = users.get(socket.id);
    if (!user || user.isBanned) return;
    if (room === 'dm' && targetSocket) {
      io.to(targetSocket).emit('dm_reaction', { msgId, emoji, userId: user.userId });
      socket.emit('dm_reaction', { msgId, emoji, userId: user.userId });
      return;
    }
    const list = roomHistory[room];
    if (!list) return;
    const msg = list.find(m => m.id === msgId);
    if (!msg) return;
    if (!msg.reactions[emoji]) msg.reactions[emoji] = [];
    const idx = msg.reactions[emoji].indexOf(user.userId);
    if (idx === -1) msg.reactions[emoji].push(user.userId);
    else {
      msg.reactions[emoji].splice(idx, 1);
      if (!msg.reactions[emoji].length) delete msg.reactions[emoji];
    }
    io.emit('reaction_sync', { msgId, room, reactions: msg.reactions });
  });

  socket.on('delete_message', ({ msgId, room, targetSocket }) => {
    const user = users.get(socket.id);
    if (!user) return;
    if (room === 'dm' && targetSocket) {
      io.to(targetSocket).emit('message_deleted', { msgId, room });
      socket.emit('message_deleted', { msgId, room });
      return;
    }
    const list = roomHistory[room];
    if (!list) return;
    const idx = list.findIndex(m => m.id === msgId && (m.senderId === user.userId || user.isAdmin));
    if (idx !== -1) {
      list.splice(idx, 1);
      io.emit('message_deleted', { msgId, room });
    }
  });

  socket.on('typing', ({ room, targetSocket, isTyping }) => {
    const user = users.get(socket.id);
    if (!user || user.isBanned) return;
    if (room === 'dm' && targetSocket) {
      io.to(targetSocket).emit('user_typing', { room: 'dm', fromSocket: socket.id, name: user.name, isTyping });
    } else {
      socket.broadcast.emit('user_typing', { room, name: user.name, isTyping });
    }
  });

  socket.on('launch_fireworks', () => {
    const user = users.get(socket.id);
    if (!user || user.isBanned) return;
    io.emit('fireworks_show', { by: user.name });
  });

  socket.on('admin_auth', (password) => {
    if (password === ADMIN_PASS) {
      const u = users.get(socket.id);
      if (u) {
        u.isAdmin = true;
        u.verified = true;
        u.badge = '👑 Создатель 2027';
        users.set(socket.id, u);
        emitOnlineUsers();
      }
      socket.emit('admin_auth_result', { ok: true });
    } else {
      socket.emit('admin_auth_result', { ok: false });
    }
  });

  socket.on('admin_action', ({ password, action, payload }) => {
    if (password !== ADMIN_PASS) return;

    if (action === 'announce') {
      io.emit('global_announcement', String(payload || '🎄 С Новым 2027 годом!'));
    }
    if (action === 'set_pin') {
      pinnedBannerText = String(payload || '🎄 С Новым 2027 годом!');
      io.emit('pin_updated', pinnedBannerText);
    }
    if (action === 'clear_room' && roomHistory[payload]) {
      roomHistory[payload] = [];
      io.emit('room_cleared', payload);
    }
    if (action === 'gift_all') {
      for (const [sid, u] of users.entries()) {
        u.stars = (u.stars || 0) + 100;
        u.badge = '🎁 Подарок 2027';
        users.set(sid, u);
        io.to(sid).emit('balance_update', {
          stars: u.stars,
          ton: u.ton,
          nfts: u.nfts,
          note: '🎁 Вам начислено +100 ⭐ от Создателя! С Новым 2027 годом!'
        });
      }
      emitOnlineUsers();
    }
    if (action === 'kick_user' && payload) {
      const target = io.sockets.sockets.get(payload);
      if (target) {
        target.emit('kicked', 'Вы отключены администратором.');
        target.disconnect(true);
      }
    }
    if (action === 'ban_user' && payload) {
      const matches = findUserSocketsByUserId(payload);
      const targetUser = users.get(payload);
      if (targetUser) matches.push({ sid: payload, u: targetUser });
      const seen = new Set();
      matches.forEach(({ sid, u }) => {
        if (seen.has(sid)) return;
        seen.add(sid);
        u.isBanned = true;
        bannedIds.add(u.userId);
        if (u.phone) bannedIds.add(u.phone);
        users.set(sid, u);
        io.to(sid).emit('account_banned', { text: BAN_TEXT });
      });
      emitOnlineUsers();
    }
    if (action === 'unban_user' && payload) {
      const matches = findUserSocketsByUserId(payload);
      const targetUser = users.get(payload);
      if (targetUser) matches.push({ sid: payload, u: targetUser });
      const seen = new Set();
      matches.forEach(({ sid, u }) => {
        if (seen.has(sid)) return;
        seen.add(sid);
        u.isBanned = false;
        bannedIds.delete(u.userId);
        if (u.phone) bannedIds.delete(u.phone);
        users.set(sid, u);
        io.to(sid).emit('account_unbanned');
      });
      emitOnlineUsers();
    }
    if (action === 'toggle_verify' && payload) {
      const targetUser = users.get(payload.socketId);
      if (targetUser) {
        targetUser.verified = Boolean(payload.value);
        users.set(payload.socketId, targetUser);
        io.to(payload.socketId).emit('verify_update', { verified: targetUser.verified });
        emitOnlineUsers();
      }
    }
    if (action === 'give_assets' && payload) {
      const targetUser = users.get(payload.socketId);
      if (targetUser) {
        const dStars = Number(payload.stars) || 0;
        const dTon = Number(payload.ton) || 0;
        const nftName = (payload.nft || '').trim();
        targetUser.stars = Math.max(0, (targetUser.stars || 0) + dStars);
        targetUser.ton = Math.max(0, Number(((targetUser.ton || 0) + dTon).toFixed(2)));
        if (nftName && !targetUser.nfts.includes(nftName)) {
          targetUser.nfts.push(nftName);
        }
        users.set(payload.socketId, targetUser);
        const parts = [];
        if (dStars !== 0) parts.push(`${dStars > 0 ? '+' : ''}${dStars} ⭐`);
        if (dTon !== 0) parts.push(`${dTon > 0 ? '+' : ''}${dTon} TON`);
        if (nftName) parts.push(`NFT: ${nftName}`);
        io.to(payload.socketId).emit('balance_update', {
          stars: targetUser.stars,
          ton: targetUser.ton,
          nfts: targetUser.nfts,
          note: parts.length ? `Администратор обновил баланс: ${parts.join(', ')}` : 'Баланс обновлён'
        });
        emitOnlineUsers();
      }
    }
  });

  socket.on('disconnect', () => {
    users.delete(socket.id);
    emitOnlineUsers();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`MissGram 2027 v7.0 запущен на порту ${PORT}`);
});
                                  
