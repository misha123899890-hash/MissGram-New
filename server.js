const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 1e7
});

app.use(express.static(path.join(__dirname)));

const users = new Map();
const roomHistory = {
  newyear: [],
  general: [],
  flood: []
};
const MAX_HISTORY = 80;

const DAILY_GIFTS = {
  16: { id: 'g16', title: 'Снежинка', type: 'badge', value: '❄️ Снежинка', desc: 'Зимний статус в профиле и чатах' },
  17: { id: 'g17', title: 'Снеговик', type: 'avatar', value: '⛄', desc: 'Новый аватар для аккаунта' },
  18: { id: 'g18', title: 'Мандаринка', type: 'badge', value: '🍊 Мандаринка', desc: 'Праздничный статус рядом с именем' },
  19: { id: 'g19', title: 'Северный олень', type: 'avatar', value: '🦌', desc: 'Новый новогодний аватар' },
  20: { id: 'g20', title: 'Ёлочка', type: 'badge', value: '🎄 Ёлочка', desc: 'Новогодний значок профиля' },
  21: { id: 'g21', title: 'Пингвин', type: 'avatar', value: '🐧', desc: 'Зимний аватар для профиля' },
  22: { id: 'g22', title: 'Хлопушка', type: 'badge', value: '🎉 Хлопушка', desc: 'Праздничный бейдж' },
  23: { id: 'g23', title: 'Эльф', type: 'avatar', value: '🧝', desc: 'Аватар помощника Санты' },
  24: { id: 'g24', title: 'Сюрприз', type: 'badge', value: '🎁 Сюрприз', desc: 'Подарочный статус' },
  25: { id: 'g25', title: 'Пряник', type: 'avatar', value: '🍪', desc: 'Новогодний аватар' },
  26: { id: 'g26', title: 'Звезда', type: 'badge', value: '⭐ Звезда', desc: 'Яркий статус в чате' },
  27: { id: 'g27', title: 'Белый мишка', type: 'avatar', value: '🐻‍❄️', desc: 'Арктический аватар' },
  28: { id: 'g28', title: 'Салют', type: 'badge', value: '🎆 Салют', desc: 'Праздничный бейдж' },
  29: { id: 'g29', title: 'Снегурочка', type: 'avatar', value: '👸', desc: 'Зимний аватар' },
  30: { id: 'g30', title: 'Санта', type: 'avatar', value: '🎅', desc: 'Главный новогодний аватар' },
  31: { id: 'g31', title: 'VIP 2027', type: 'badge', value: '👑 2027 VIP', desc: 'Итоговый статус новогоднего ивента' }
};

function getGiftForDay(day) {
  return DAILY_GIFTS[day] || {
    id: `g${day}`,
    title: `Подарок дня #${day}`,
    type: 'badge',
    value: '✨ Новогодний',
    desc: 'Ежедневный подарок ивента MissGram'
  };
}

function broadcastUsers() {
  io.emit('users_update', Array.from(users.values()));
}

io.on('connection', (socket) => {
  socket.on('join', (profile) => {
    const user = {
      socketId: socket.id,
      userId: profile.userId || socket.id,
      name: (profile.name || 'Пользователь').slice(0, 24),
      avatar: profile.avatar || '🎄',
      color: profile.color || '#3390ec',
      badge: profile.badge || ''
    };
    users.set(socket.id, user);

    socket.emit('init_data', {
      history: roomHistory,
      serverDay: new Date().getDate()
    });

    broadcastUsers();
  });

  socket.on('update_profile', (updates) => {
    const user = users.get(socket.id);
    if (!user) return;
    if (typeof updates.name === 'string' && updates.name.trim()) {
      user.name = updates.name.trim().slice(0, 24);
    }
    if (typeof updates.avatar === 'string') user.avatar = updates.avatar;
    if (typeof updates.color === 'string') user.color = updates.color;
    if (typeof updates.badge === 'string') user.badge = updates.badge;
    users.set(socket.id, user);
    broadcastUsers();
  });

  socket.on('claim_gift', (day) => {
    const numericDay = Number(day);
    socket.emit('gift_claimed', {
      day: numericDay,
      gift: getGiftForDay(numericDay)
    });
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
      senderColor: sender.color,
      senderBadge: sender.badge,
      room: data.room,
      targetSocket: data.targetSocket || null,
      text: (data.text || '').slice(0, 3000),
      image: data.image || null,
      audio: data.audio || null,
      replyTo: data.replyTo || null,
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
      io.to(targetSocket).emit('reaction_updated', { msgId, room, emoji, userId: user.userId });
      socket.emit('reaction_updated', { msgId, room, emoji, userId: user.userId });
      return;
    }

    const list = roomHistory[room];
    if (!list) return;
    const msg = list.find(m => m.id === msgId);
    if (!msg) return;

    if (!msg.reactions[emoji]) msg.reactions[emoji] = [];
    const idx = msg.reactions[emoji].indexOf(user.userId);
    if (idx === -1) {
      msg.reactions[emoji].push(user.userId);
    } else {
      msg.reactions[emoji].splice(idx, 1);
      if (msg.reactions[emoji].length === 0) delete msg.reactions[emoji];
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
    const idx = list.findIndex(m => m.id === msgId && m.senderId === user.userId);
    if (idx !== -1) {
      list.splice(idx, 1);
      io.emit('message_deleted', { msgId, room });
    }
  });

  socket.on('typing', ({ room, targetSocket, isTyping }) => {
    const user = users.get(socket.id);
    if (!user) return;

    if (room === 'dm' && targetSocket) {
      io.to(targetSocket).emit('user_typing', {
        room: 'dm',
        fromSocket: socket.id,
        name: user.name,
        isTyping
      });
    } else {
      socket.broadcast.emit('user_typing', {
        room,
        name: user.name,
        isTyping
      });
    }
  });

  socket.on('disconnect', () => {
    users.delete(socket.id);
    broadcastUsers();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`MissGram Telegram-style server running on port ${PORT}`);
});
