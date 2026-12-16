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
const users = new Map();

const roomHistory = {
  newyear: [
    {
      id: 'ny2027_start',
      senderId: 'system',
      senderName: 'MissGram 2027',
      senderAvatar: '🎄',
      senderAvatarType: 'emoji',
      senderColor: '#3390ec',
      senderBadge: '🎄 С Новым 2027 годом!',
      room: 'newyear',
      text: '🎄 С Новым 2027 годом! Входите по любому номеру, получайте код в пуш-уведомлении, ставьте аватарки из галереи и общайтесь как в Telegram!',
      time: '00:01',
      reactions: { '🎄': ['sys'], '🥂': ['sys'] }
    }
  ],
  general: [],
  flood: []
};

let pinnedText = '🎄 С Новым 2027 годом! Новые аватарки из галереи, вход по номеру и 2FA уже в MissGram!';
const MAX_HISTORY = 120;

const DAILY_GIFTS = {
  16: { title: 'Снежинка 2027', type: 'badge', value: '❄️ Снежинка 2027' },
  17: { title: 'Снеговик 2027', type: 'avatar', value: '⛄' },
  18: { title: 'Мандариновый VIP', type: 'badge', value: '🍊 С Новым 2027!' },
  19: { title: 'Северный Олень', type: 'avatar', value: '🦌' },
  20: { title: 'Ёлка 2027', type: 'badge', value: '🎄 Ёлка 2027' },
  21: { title: 'Пингвин 2027', type: 'avatar', value: '🐧' },
  22: { title: 'Салют 2027', type: 'badge', value: '🎆 Салют 2027' },
  23: { title: 'Эльф Санты', type: 'avatar', value: '🧝' },
  24: { title: 'Подарок 2027', type: 'badge', value: '🎁 Подарок 2027' },
  25: { title: 'Пряник 2027', type: 'avatar', value: '🍪' },
  26: { title: 'Звезда 2027', type: 'badge', value: '⭐ Звезда 2027' },
  27: { title: 'Белый Мишка', type: 'avatar', value: '🐻‍❄️' },
  28: { title: 'Шампанское 2027', type: 'badge', value: '🥂 С 2027 годом!' },
  29: { title: 'Снегурочка', type: 'avatar', value: '👸' },
  30: { title: 'Санта 2027', type: 'avatar', value: '🎅' },
  31: { title: 'Король 2027', type: 'badge', value: '👑 Легенда 2027' }
};

function broadcastUsers() {
  io.emit('users_update', Array.from(users.values()));
}

io.on('connection', (socket) => {
  socket.on('join', (profile) => {
    const user = {
      socketId: socket.id,
      userId: profile.userId || socket.id,
      phone: (profile.phone || '').slice(0, 24),
      name: (profile.name || 'Пользователь 2027').slice(0, 24),
      username: (profile.username || 'user2027').slice(0, 20),
      avatar: profile.avatar || '🎄',
      avatarType: profile.avatarType || 'emoji',
      badge: profile.badge || '🎄 С 2027 годом!',
      isAdmin: Boolean(profile.isAdmin),
      has2FA: Boolean(profile.twoFactorEnabled)
    };
    users.set(socket.id, user);

    socket.emit('init_data', {
      history: roomHistory,
      pinnedText,
      serverDay: new Date().getDate()
    });

    broadcastUsers();
  });

  socket.on('update_profile', (updates) => {
    const user = users.get(socket.id);
    if (!user) return;
    if (updates.name) user.name = String(updates.name).slice(0, 24);
    if (updates.username) user.username = String(updates.username).slice(0, 20);
    if (updates.avatar) user.avatar = String(updates.avatar);
    if (updates.avatarType) user.avatarType = updates.avatarType === 'photo' ? 'photo' : 'emoji';
    if (typeof updates.badge === 'string') user.badge = updates.badge;
    if (typeof updates.isAdmin === 'boolean') user.isAdmin = updates.isAdmin;
    if (typeof updates.twoFactorEnabled === 'boolean') user.has2FA = updates.twoFactorEnabled;
    users.set(socket.id, user);
    broadcastUsers();
  });

  socket.on('claim_gift', (day) => {
    const d = Number(day);
    const gift = DAILY_GIFTS[d] || { title: `Сюрприз #${d}`, type: 'badge', value: '🎄 С Новым 2027 годом!' };
    socket.emit('gift_claimed', { day: d, gift });
  });

  socket.on('send_message', (data) => {
    const sender = users.get(socket.id);
    if (!sender) return;

    const msg = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      senderId: sender.userId,
      senderSocket: socket.id,
      senderName: sender.name,
      senderAvatar: sender.avatar,
      senderAvatarType: sender.avatarType,
      senderBadge: sender.badge,
      room: data.room,
      targetSocket: data.targetSocket || null,
      text: (data.text || '').slice(0, 3000),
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
      if (roomHistory[msg.room].length > MAX_HISTORY) {
        roomHistory[msg.room].shift();
      }
      io.emit('new_message', msg);
    }
  });

  socket.on('toggle_reaction', ({ msgId, room, emoji, targetSocket }) => {
    const user = users.get(socket.id);
    if (!user) return;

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
    if (!user) return;
    if (room === 'dm' && targetSocket) {
      io.to(targetSocket).emit('user_typing', { room: 'dm', fromSocket: socket.id, name: user.name, isTyping });
    } else {
      socket.broadcast.emit('user_typing', { room, name: user.name, isTyping });
    }
  });

  // Админ-панель (пароль misha777)
  socket.on('admin_auth', (password) => {
    if (password === ADMIN_PASS) {
      const user = users.get(socket.id);
      if (user) {
        user.isAdmin = true;
        user.badge = '👑 Создатель 2027';
        users.set(socket.id, user);
        broadcastUsers();
      }
      socket.emit('admin_auth_result', { ok: true });
    } else {
      socket.emit('admin_auth_result', { ok: false });
    }
  });

  socket.on('admin_action', ({ password, action, payload }) => {
    if (password !== ADMIN_PASS) return;
    if (action === 'announce') io.emit('global_announcement', String(payload || '🎄 С Новым 2027 годом!'));
    if (action === 'set_pin') {
      pinnedText = String(payload || '🎄 С Новым 2027 годом!');
      io.emit('pin_updated', pinnedText);
    }
    if (action === 'clear_room' && roomHistory[payload]) {
      roomHistory[payload] = [];
      io.emit('room_cleared', payload);
    }
    if (action === 'gift_all') {
      io.emit('mass_gift', '🎁 Подарок 2027 от Создателя!');
    }
    if (action === 'kick_user' && payload) {
      const target = io.sockets.sockets.get(payload);
      if (target) {
        target.emit('kicked', 'Вы были отключены администратором MissGram.');
        target.disconnect(true);
      }
    }
  });

  socket.on('disconnect', () => {
    users.delete(socket.id);
    broadcastUsers();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`MissGram 2027 v5.0 запущен на порту ${PORT}`);
});
        
