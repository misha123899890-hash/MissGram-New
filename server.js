const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 1e7 // До 10 МБ для картинок и голосовых
});

app.use(express.static(path.join(__dirname)));

// Хранилище в памяти (история сообщений по комнатам и активные пользователи)
const users = new Map(); // socket.id -> userData
const roomHistory = {
  'newyear': [],
  'general': [],
  'flood': []
};
const MAX_HISTORY = 60;

// Подарки по дням месяца (16..31 декабря + бонусные)
const DAILY_GIFTS = {
  16: { id: 'g16', title: 'Снежинка-новичок', type: 'badge', value: '❄️ Снежинка', desc: 'Редкий зимний статус рядом с ником!' },
  17: { id: 'g17', title: 'Аватар: Снеговик', type: 'avatar', value: '⛄', desc: 'Новый праздничный аватар для профиля!' },
  18: { id: 'g18', title: 'Бейдж: Мандаринка', type: 'badge', value: '🍊 Мандаринка', desc: 'Запах Нового года в каждом сообщении!' },
  19: { id: 'g19', title: 'Аватар: Северный Олень', type: 'avatar', value: '🦌', desc: 'Помощник Санты теперь на твоей аватарке!' },
  20: { id: 'g20', title: 'Бейдж: Ёлочка', type: 'badge', value: '🎄 Ёлочка', desc: 'Праздничный значок у твоего имени!' },
  21: { id: 'g21', title: 'Аватар: Пингвинёнок', type: 'avatar', value: '🐧', desc: 'Зимний гость с Южного полюса!' },
  22: { id: 'g22', title: 'Бейдж: Хлопушка', type: 'badge', value: '🎉 Хлопушка', desc: 'Взрыв праздничного настроения!' },
  23: { id: 'g23', title: 'Аватар: Эльф', type: 'avatar', value: '🧝', desc: 'Мастер новогодних подарков!' },
  24: { id: 'g24', title: 'Бейдж: Подарок', type: 'badge', value: '🎁 Сюрприз', desc: 'Твой профиль украшен подарком!' },
  25: { id: 'g25', title: 'Аватар: Пряник', type: 'avatar', value: '🍪', desc: 'Сладкий имбирный человечек!' },
  26: { id: 'g26', title: 'Бейдж: Звезда', type: 'badge', value: '⭐ Звезда', desc: 'Сияй ярче всех в чате!' },
  27: { id: 'g27', title: 'Аватар: Белый Мишка', type: 'avatar', value: '🐻‍❄️', desc: 'Уютный полярный медведь!' },
  28: { id: 'g28', title: 'Бейдж: Фейерверк', type: 'badge', value: '🎆 Салют', desc: 'Обратный отсчёт уже начался!' },
  29: { id: 'g29', title: 'Аватар: Снегурочка', type: 'avatar', value: '👸', desc: 'Волшебный зимний образ!' },
  30: { id: 'g30', title: 'Аватар: Санта Клаус', type: 'avatar', value: '🎅', desc: 'Легендарный аватар главного волшебника!' },
  31: { id: 'g31', title: 'Легенда 2027', type: 'badge', value: '👑 2027 VIP', desc: 'Главный новогодний титул MissGram!' }
};

function getDefaultGift(day) {
  return DAILY_GIFTS[day] || {
    id: `g${day}`,
    title: `Зимний сувенир #${day}`,
    type: 'badge',
    value: '✨ Зимний гость',
    desc: 'Специальный подарок новогоднего сезона!'
  };
}

function broadcastUsers() {
  const list = Array.from(users.values());
  io.emit('users_update', list);
}

io.on('connection', (socket) => {
  // Вход пользователя
  socket.on('join', (profile) => {
    const user = {
      socketId: socket.id,
      userId: profile.userId || socket.id,
      name: (profile.name || 'Гость').slice(0, 20),
      avatar: profile.avatar || '🎄',
      color: profile.color || '#3b82f6',
      badge: profile.badge || '',
      snowflakes: profile.snowflakes || 0
    };
    users.set(socket.id, user);
    socket.join('newyear');

    // Отправляем историю всех комнат и каталог подарков
    socket.emit('init_data', {
      history: roomHistory,
      gifts: DAILY_GIFTS,
      serverDay: new Date().getDate()
    });

    broadcastUsers();
  });

  // Обновление профиля (смена аватара/бейджа после подарка)
  socket.on('update_profile', (updates) => {
    const user = users.get(socket.id);
    if (!user) return;
    Object.assign(user, updates);
    users.set(socket.id, user);
    broadcastUsers();
  });

  // Открытие ежедневного подарка
  socket.on('claim_gift', (day) => {
    const gift = getDefaultGift(day);
    socket.emit('gift_claimed', { day, gift });
  });

  // Отправка сообщения (в комнату или ЛС)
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
      room: data.room, // 'newyear' | 'general' | 'flood' | 'dm'
      targetSocket: data.targetSocket || null,
      text: (data.text || '').slice(0, 2000),
      image: data.image || null,
      audio: data.audio || null,
      replyTo: data.replyTo || null,
      time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      reactions: {}
    };

    if (msg.room === 'dm' && msg.targetSocket) {
      // Личное сообщение: отправляем получателю и себе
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

  // Реакции на сообщения
  socket.on('toggle_reaction', ({ msgId, room, emoji, targetSocket }) => {
    const user = users.get(socket.id);
    if (!user) return;

    if (room === 'dm') {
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

  // Удаление своего сообщения
  socket.on('delete_message', ({ msgId, room, targetSocket }) => {
    const user = users.get(socket.id);
    if (!user) return;

    if (room === 'dm') {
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

  // Индикатор "печатает..."
  socket.on('typing', ({ room, targetSocket, isTyping }) => {
    const user = users.get(socket.id);
    if (!user) return;
    if (room === 'dm' && targetSocket) {
      io.to(targetSocket).emit('user_typing', { room: 'dm', fromSocket: socket.id, name: user.name, isTyping });
    } else {
      socket.broadcast.emit('user_typing', { room, name: user.name, isTyping });
    }
  });

  socket.on('disconnect', () => {
    users.delete(socket.id);
    broadcastUsers();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`MissGram New Year Edition запущен на порту ${PORT}`);
});
