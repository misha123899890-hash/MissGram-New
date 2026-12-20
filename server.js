const express = require('express');
const http = require('http');
const path = require('path');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const ADMIN_SECRET = 'misha777';
let isMaintenanceMode = false;

mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000, socketTimeoutMS: 45000 })
  .then(() => console.log('✅ MongoDB подключена!'))
  .catch(err => console.error('❌ Ошибка MongoDB:', err));

mongoose.connection.on('disconnected', () => {
  setTimeout(() => mongoose.connect(process.env.MONGODB_URI), 3000);
});

// --- СХЕМЫ ---
const giftItemSchema = new mongoose.Schema({
  id: String, name: String, emoji: String, bg: String, bgName: String, number: Number, from: String,
  image: String, isOnSale: { type: Boolean, default: false }, price: { type: Number, default: 0 }
}, { _id: false });

const storySchema = new mongoose.Schema({ text: String, createdAt: { type: Date, default: Date.now } }, { _id: false });

const promoCodeSchema = new mongoose.Schema({
  code: { type: String, unique: true, required: true },
  stars: { type: Number, default: 0 },
  ton: { type: Number, default: 0 },
  maxActivations: { type: Number, default: 1 },
  usedBy: { type: [String], default: [] },
  createdBy: String,
  createdAt: { type: Date, default: Date.now }
});

const userSchema = new mongoose.Schema({
  phone: { type: String, unique: true, required: true },
  deviceId: { type: String, default: '' },
  firstName: { type: String, default: 'User' }, lastName: { type: String, default: '' },
  username: { type: String, unique: true, sparse: true }, bio: { type: String, default: '' },
  password: { type: String, default: '' },
  stars: { type: Number, default: 500 }, ton: { type: Number, default: 0 },
  gifts: { type: [giftItemSchema], default: [] },
  frozen: { type: Boolean, default: false }, frozenUntil: { type: Date, default: null },
  banned: { type: Boolean, default: false }, banReason: { type: String, default: '' },
  avatar: { type: String, default: '' }, avatarColor: { type: String, default: '#7c3aed' },
  role: { type: String, default: 'user' },
  verified: { type: Boolean, default: false }, premium: { type: Boolean, default: false },
  xp: { type: Number, default: 0 }, level: { type: Number, default: 1 },
  lastSeen: { type: Date, default: Date.now },
  hidePhone: { type: Boolean, default: false },
  snowmanGift: { type: Boolean, default: false },
  newYearBadge: { type: Boolean, default: false },
  battlePassPremium: { type: Boolean, default: false },
  battlePassClaimed: { type: Boolean, default: false },
  battlePassPremiumClaimed: { type: Boolean, default: false },
  stories: { type: [storySchema], default: [] },
  clickerScore: { type: Number, default: 0 },
  messagesCount: { type: Number, default: 0 },
  gamesPlayed: { type: Number, default: 0 },
  friends: { type: [String], default: [] }
});

const chatSchema = new mongoose.Schema({
  chatId: { type: String, unique: true, required: true },
  type: { type: String, enum: ['global', 'private', 'group', 'channel'], required: true },
  title: String, avatar: String, username: { type: String, sparse: true }, ownerPhone: String, participants: [String],
  lastMessage: { type: String, default: '' }, lastTime: { type: String, default: '' },
  pinnedMessages: { type: [String], default: [] }
});

const messageSchema = new mongoose.Schema({
  chatId: { type: String, required: true, index: true },
  senderPhone: String, senderName: String, senderUsername: String,
  text: String, time: String, createdAt: { type: Date, default: Date.now },
  reactions: { type: Object, default: {} },
  replyTo: { type: String, default: null },
  image: { type: String, default: null },
  deleted: { type: Boolean, default: false }
});

const User = mongoose.model('User', userSchema);
const Chat = mongoose.model('Chat', chatSchema);
const Message = mongoose.model('Message', messageSchema);
const PromoCode = mongoose.model('PromoCode', promoCodeSchema);

// --- NFT LIST ---
const NFT_LIST = [
  { name: 'Plush Pepe', emoji: '🐸', price: 1000, image: 'https://i.postimg.cc/XXXXX/pepe.jpg' },
  { name: 'Durov\'s Cap', emoji: '🧢', price: 1500, image: 'https://i.postimg.cc/XXXXX/cap.jpg' },
  { name: 'Heart Locket', emoji: '💖', price: 2000, image: 'https://i.postimg.cc/XXXXX/heart.jpg' },
  { name: 'Algorithm Cup', emoji: '🏆', price: 2500, image: 'https://i.postimg.cc/XXXXX/cup.jpg' },
  { name: 'Intelligence Cup', emoji: '🧠', price: 3000, image: 'https://i.postimg.cc/XXXXX/brain.jpg' },
  { name: 'Resistance Dog', emoji: '🐶', price: 3500, image: 'https://i.postimg.cc/XXXXX/dog.jpg' },
  { name: 'Precious Peach', emoji: '🍑', price: 4000, image: 'https://i.postimg.cc/XXXXX/peach.jpg' },
  { name: 'Scared Cat', emoji: '🙀', price: 4500, image: 'https://i.postimg.cc/XXXXX/cat.jpg' },
  { name: 'Durov\'s Glasses', emoji: '🕶️', price: 5000, image: 'https://i.postimg.cc/XXXXX/glasses.jpg' },
  { name: 'Loot Bag', emoji: '💰', price: 5500, image: 'https://i.postimg.cc/XXXXX/bag.jpg' },
  { name: 'Heroic Helmet', emoji: '🪖', price: 6000, image: 'https://i.postimg.cc/XXXXX/helmet.jpg' },
  { name: 'Astral Shard', emoji: '🌌', price: 6500, image: 'https://i.postimg.cc/XXXXX/shard.jpg' },
  { name: 'Gem Signet', emoji: '💎', price: 7000, image: 'https://i.postimg.cc/XXXXX/signet.jpg' },
  { name: 'Mighty Arm', emoji: '💪', price: 7500, image: 'https://i.postimg.cc/XXXXX/arm.jpg' },
  { name: 'Nail Bracelet', emoji: '📿', price: 8000, image: 'https://i.postimg.cc/XXXXX/bracelet.jpg' },
  { name: 'Westside Sign', emoji: '🤟', price: 8500, image: 'https://i.postimg.cc/XXXXX/sign.jpg' },
  { name: 'Hoarse Horse', emoji: '🐴', price: 9000, image: 'https://i.postimg.cc/XXXXX/horse.jpg' },
  { name: 'Chill Flame', emoji: '🔥', price: 9500, image: 'https://i.postimg.cc/XXXXX/flame.jpg' },
  { name: 'Snoop Dogg', emoji: '🐕', price: 10000, image: 'https://i.postimg.cc/XXXXX/snoop.jpg' },
  { name: 'Snoop Cigar', emoji: '🚬', price: 10500, image: 'https://i.postimg.cc/XXXXX/cigar.jpg' },
  { name: 'UFC Strike', emoji: '🥊', price: 11000, image: 'https://i.postimg.cc/XXXXX/ufc.jpg' },
  { name: 'Khabib\'s Papakha', emoji: '🎩', price: 11500, image: 'https://i.postimg.cc/XXXXX/papakha.jpg' },
  { name: 'Neko Helmet', emoji: '🐱', price: 12000, image: 'https://i.postimg.cc/XXXXX/neko.jpg' },
  { name: 'Bonded Ring', emoji: '💍', price: 12500, image: 'https://i.postimg.cc/XXXXX/ring.jpg' },
  { name: 'Low Rider', emoji: '🚗', price: 13000, image: 'https://i.postimg.cc/XXXXX/car.jpg' },
  { name: 'Vintage Cigar', emoji: '💨', price: 13500, image: 'https://i.postimg.cc/XXXXX/vintage.jpg' },
  { name: 'Swiss Watch', emoji: '⌚', price: 14000, image: 'https://i.postimg.cc/XXXXX/watch.jpg' },
  { name: 'Electric Skull', emoji: '💀', price: 14500, image: 'https://i.postimg.cc/XXXXX/skull.jpg' },
  { name: 'Ion Gem', emoji: '💠', price: 15000, image: 'https://i.postimg.cc/XXXXX/ion.jpg' },
  { name: 'Signet Ring', emoji: '💍', price: 15500, image: 'https://i.postimg.cc/XXXXX/signet2.jpg' },
  { name: 'Sakura Flower', emoji: '🌸', price: 16000, image: 'https://i.postimg.cc/XXXXX/sakura.jpg' },
  { name: 'Mad Pumpkin', emoji: '🎃', price: 16500, image: 'https://i.postimg.cc/XXXXX/pumpkin.jpg' },
  { name: 'Skull Flower', emoji: '🌺', price: 17000, image: 'https://i.postimg.cc/XXXXX/skullflower.jpg' },
  { name: 'Kissed Frog', emoji: '🐸', price: 17500, image: 'https://i.postimg.cc/XXXXX/kissedfrog.jpg' },
  { name: 'Toy Bear', emoji: '🧸', price: 18000, image: 'https://i.postimg.cc/XXXXX/bear.jpg' },
  { name: 'Witch Hat', emoji: '🧙', price: 18500, image: 'https://i.postimg.cc/XXXXX/witch.jpg' },
  { name: 'Instant Ramen', emoji: '🍜', price: 19000, image: 'https://i.postimg.cc/XXXXX/ramen.jpg' },
  { name: 'Vice Cream', emoji: '🍦', price: 19500, image: 'https://i.postimg.cc/XXXXX/cream.jpg' },
  { name: 'Pool Float', emoji: '🏊', price: 20000, image: 'https://i.postimg.cc/XXXXX/float.jpg' },
  { name: 'Homemade Cake', emoji: '🍰', price: 20500, image: 'https://i.postimg.cc/XXXXX/cake.jpg' },
  { name: 'Desk Calendar', emoji: '📅', price: 21000, image: 'https://i.postimg.cc/XXXXX/calendar.jpg' },
  { name: 'B-Day Candle', emoji: '🕯️', price: 21500, image: 'https://i.postimg.cc/XXXXX/candle.jpg' },
  { name: 'Lol Pop', emoji: '🍭', price: 22000, image: 'https://i.postimg.cc/XXXXX/pop.jpg' },
  { name: 'Cookie Heart', emoji: '🍪', price: 22500, image: 'https://i.postimg.cc/XXXXX/cookie.jpg' },
  { name: 'Evil Eye', emoji: '🧿', price: 23000, image: 'https://i.postimg.cc/XXXXX/eye.jpg' },
  { name: 'Снеговик 2027', emoji: '⛄', price: 500, image: 'https://i.postimg.cc/rpk4HBqF/fb3384b6cb5396e267b6825d56db62f0.jpg' },
  { name: 'Ёлка 2027', emoji: '🎄', price: 1000, image: 'https://i.postimg.cc/NjTTpsvg/9b652fe11b2ccf7521b93408c0f85457.jpg' },
  { name: 'Подарок 2027', emoji: '🎁', price: 2000, image: 'https://i.postimg.cc/RZffXSxN/9fb22e6864d97e911556cdab466903a3.jpg' },
  { name: 'Дед Мороз 2027', emoji: '🎅', price: 5000, image: 'https://i.postimg.cc/43gc0DXf/a9399d55b3dc77b7435cf5abaae8fb33.jpg' }
];

async function init() {
  if (!await Chat.findOne({ chatId: 'global' })) {
    await Chat.create({ chatId: 'global', type: 'global', title: 'MissGram Global', avatar: '', participants: [], lastMessage: 'Добро пожаловать!', lastTime: '12:00' });
  }
}
init();

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.use(express.static(__dirname));

const pendingCodes = {};
function normalizePhone(phone) { return String(phone || '').replace(/[^\d+]/g, ''); }
async function getUserChats(phone) { return await Chat.find({ $or: [{ type: { $in: ['global', 'group', 'channel'] } }, { participants: phone }] }).sort({ updatedAt: -1 }).lean(); }
async function publicUsers() { return await User.find({}, 'phone firstName lastName username gifts bio frozen banned role avatar avatarColor verified premium lastSeen level stories friends').lean(); }

io.on('connection', (socket) => {

  socket.on('request_code', ({ phone }) => {
    const cleanPhone = normalizePhone(phone);
    if (cleanPhone.length < 5) return socket.emit('auth_err', 'Введите корректный номер');
    const code = Math.floor(10000 + Math.random() * 90000).toString();
    pendingCodes[cleanPhone] = code;
    socket.emit('code_sent', { phone: cleanPhone, demoCode: code });
  });

  socket.on('verify_code', async ({ phone, code, deviceId }) => {
    const cleanPhone = normalizePhone(phone);
    if (!pendingCodes[cleanPhone] || pendingCodes[cleanPhone] !== String(code).trim()) return socket.emit('auth_err', 'Неверный код');
    delete pendingCodes[cleanPhone];
    const user = await User.findOne({ phone: cleanPhone });
    if (user) {
      if (user.banned) return socket.emit('auth_err', `Забанен навсегда. Причина: ${user.banReason}`);
      if (user.frozen) {
        if (user.frozenUntil && user.frozenUntil < new Date()) {
          user.frozen = false;
          user.frozenUntil = null;
          await user.save();
        } else {
          return socket.emit('account_frozen');
        }
      }
      if (isMaintenanceMode && user.role !== 'dev' && user.role !== 'admin') return socket.emit('auth_err', 'Технические работы');
      user.deviceId = deviceId || user.deviceId;
      user.lastSeen = Date.now();
      await user.save();
      if (user.password) {
        io.to(cleanPhone).emit('toast_err', '⚠️ Кто-то пытается войти!');
        return socket.emit('need_password', { phone: cleanPhone });
      }
      socket.join(cleanPhone);
      const chats = await getUserChats(cleanPhone);
      const users = await publicUsers();
      socket.emit('auth_ok', { user: user.toObject(), chats, users });
    } else {
      socket.emit('need_register', { phone: cleanPhone });
    }
  });

  socket.on('verify_password', async ({ phone, password }) => {
    const cleanPhone = normalizePhone(phone);
    const user = await User.findOne({ phone: cleanPhone });
    if (!user) return socket.emit('auth_err', 'Пользователь не найден');
    if (user.banned) return socket.emit('auth_err', `Забанен навсегда. Причина: ${user.banReason}`);
    if (user.password !== (password || '').trim()) return socket.emit('auth_err', 'Неверный пароль');
    if (user.frozen) {
      if (user.frozenUntil && user.frozenUntil < new Date()) {
        user.frozen = false;
        user.frozenUntil = null;
        await user.save();
      } else {
        return socket.emit('account_frozen');
      }
    }
    if (isMaintenanceMode && user.role !== 'dev' && user.role !== 'admin') return socket.emit('auth_err', 'Технические работы');
    user.lastSeen = Date.now();
    await user.save();
    socket.join(cleanPhone);
    const chats = await getUserChats(cleanPhone);
    const users = await publicUsers();
    socket.emit('auth_ok', { user: user.toObject(), chats, users });
  });

  socket.on('auto_login', async ({ phone }) => {
    if (!phone) return;
    try {
      await new Promise(r => setTimeout(r, 1500));
      const user = await User.findOne({ phone });
      if (user) {
        if (user.banned) return socket.emit('auth_err', `Забанен навсегда`);
        if (user.frozen) {
          if (user.frozenUntil && user.frozenUntil < new Date()) {
            user.frozen = false;
            user.frozenUntil = null;
            await user.save();
          } else {
            return socket.emit('account_frozen');
          }
        }
        if (isMaintenanceMode && user.role !== 'dev' && user.role !== 'admin') return socket.emit('auth_err', 'Технические работы');
        user.lastSeen = Date.now();
        await user.save();
        socket.join(phone);
        const chats = await getUserChats(phone);
        const users = await publicUsers();
        socket.emit('auth_ok', { user: user.toObject(), chats, users });
      } else socket.emit('auto_login_failed');
    } catch (err) { socket.emit('auto_login_failed'); }
  });

  socket.on('complete_register', async ({ phone, firstName, lastName, username, password, deviceId }) => {
    try {
      if (deviceId && await User.findOne({ deviceId, banned: true })) return socket.emit('auth_err', 'Устройство заблокировано.');
      if (await User.findOne({ username: new RegExp(`^${username}$`, 'i') })) return socket.emit('auth_err', 'Username занят');
      const user = await User.create({ phone, firstName, lastName, username, password, deviceId });
      socket.join(phone);
      const chats = await getUserChats(phone);
      const users = await publicUsers();
      io.emit('users_updated', users);
      socket.emit('auth_ok', { user: user.toObject(), chats, users });
    } catch (e) { socket.emit('auth_err', 'Ошибка'); }
  });

  socket.on('load_messages', async ({ chatId }) => {
    const msgs = await Message.find({ chatId }).sort({ _id: -1 }).limit(100).lean();
    socket.emit('chat_messages', { chatId, messages: msgs.reverse() });
  });

  socket.on('send_message', async ({ chatId, senderPhone, text, replyTo, image }) => {
    const user = await User.findOne({ phone: senderPhone });
    const chat = await Chat.findOne({ chatId });
    if (!user || !chat || (!text?.trim() && !image) || user.frozen) return;
    user.xp += 15;
    if (user.xp >= user.level * 100) { user.level += 1; user.xp = 0; }
    user.messagesCount += 1;
    user.lastSeen = Date.now();
    await user.save();
    const time = new Date().toTimeString().slice(0, 5);
    const msg = await Message.create({
      chatId, senderPhone,
      senderName: `${user.firstName} ${user.lastName}`.trim(),
      senderUsername: user.username,
      text: (text || '').trim(),
      time,
      replyTo: replyTo || null,
      image: image || null
    });
    chat.lastMessage = image ? '📷 Фото' : (text || '').trim();
    chat.lastTime = time;
    await chat.save();
    io.emit('new_message', msg.toObject());
  });

  socket.on('add_reaction', async ({ msgId, reaction }) => {
    const msg = await Message.findById(msgId);
    if (!msg) return;
    if (!msg.reactions) msg.reactions = {};
    if (!msg.reactions[reaction]) msg.reactions[reaction] = 0;
    msg.reactions[reaction] += 1;
    await msg.save();
    io.emit('reaction_updated', { msgId, reactions: msg.reactions });
  });

  socket.on('delete_message', async ({ msgId, phone }) => {
    const msg = await Message.findById(msgId);
    if (!msg) return;
    if (msg.senderPhone !== phone) return socket.emit('toast_err', 'Это не ваше сообщение');
    msg.deleted = true;
    await msg.save();
    io.emit('message_deleted', msgId);
  });

  socket.on('edit_message', async ({ msgId, phone, newText }) => {
    const msg = await Message.findById(msgId);
    if (!msg) return;
    if (msg.senderPhone !== phone) return socket.emit('toast_err', 'Это не ваше сообщение');
    msg.text = newText;
    await msg.save();
    io.emit('message_edited', { msgId, text: newText });
  });

  socket.on('pin_message', async ({ chatId, msgId }) => {
    const chat = await Chat.findOne({ chatId });
    if (!chat) return;
    if (!chat.pinnedMessages) chat.pinnedMessages = [];
    if (!chat.pinnedMessages.includes(msgId)) {
      chat.pinnedMessages.push(msgId);
      await chat.save();
    }
    io.emit('chat_pinned_updated', { chatId, pinned: chat.pinnedMessages });
  });

  socket.on('open_private_chat', async ({ myPhone, targetUsername }) => {
    const me = await User.findOne({ phone: myPhone });
    const target = await User.findOne({ username: targetUsername.replace(/^@/, '') });
    if (!me || !target || me.phone === target.phone) return;
    const pair = [me.phone, target.phone].sort();
    const chatId = `pm_${pair[0]}_${pair[1]}`;
    let chat = await Chat.findOne({ chatId });
    if (!chat) chat = await Chat.create({ chatId, type: 'private', title: target.firstName, participants: pair, lastMessage: 'Чат создан', lastTime: new Date().toTimeString().slice(0, 5) });
    io.to(me.phone).emit('chat_created', chat.toObject());
    io.to(target.phone).emit('chat_created', chat.toObject());
    socket.emit('force_open_chat', chat.toObject());
  });

  socket.on('buy_nft', async ({ phone, itemName, itemEmoji, itemPrice, itemImage }) => {
    const user = await User.findOne({ phone });
    if (!user || user.stars < itemPrice) return socket.emit('toast_err', 'Недостаточно Stars');
    user.stars -= itemPrice;
    const nft = { id: Date.now().toString(), name: itemName, emoji: itemEmoji, bg: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)', bgName: 'Winter', image: itemImage, number: Math.floor(1 + Math.random() * 9999), from: 'Куплено в магазине' };
    user.gifts.unshift(nft);
    user.gamesPlayed += 1;
    await user.save();
    io.to(user.phone).emit('user_updated', user.toObject());
    socket.emit('toast_ok', `Куплено: ${itemName}`);
  });

  socket.on('add_friend', async ({ phone, friendUsername }) => {
    const user = await User.findOne({ phone });
    const friend = await User.findOne({ username: friendUsername.replace(/^@/, '') });
    if (!user || !friend || user.phone === friend.phone) return socket.emit('toast_err', 'Нельзя добавить');
    if (user.friends.includes(friend.phone)) return socket.emit('toast_err', 'Уже в друзьях');
    user.friends.push(friend.phone);
    await user.save();
    socket.emit('toast_ok', `Вы добавили @${friend.username} в друзья`);
  });

  socket.on('guess_number', async ({ phone, number }) => {
    const user = await User.findOne({ phone });
    if (!user) return;
    const secret = Math.floor(Math.random() * 10) + 1;
    user.gamesPlayed += 1;
    if (Number(number) === secret) {
      user.stars += 100;
      await user.save();
      io.to(user.phone).emit('user_updated', user.toObject());
      socket.emit('toast_ok', `🎉 Угадал! Это было ${secret}. +100 Stars`);
    } else {
      await user.save();
      socket.emit('toast_err', `😔 Не угадал. Было ${secret}`);
    }
  });

  socket.on('play_dice', async ({ phone }) => {
    const user = await User.findOne({ phone });
    if (!user || user.stars < 50) return socket.emit('toast_err', 'Недостаточно Stars (нужно 50)');
    user.stars -= 50;
    user.gamesPlayed += 1;
    const bot = Math.floor(Math.random() * 6) + 1;
    const player = Math.floor(Math.random() * 6) + 1;
    if (player > bot) { user.stars += 100; socket.emit('toast_ok', `🎲 Вы выиграли! ${player} > ${bot} (+100 ⭐)`); }
    else if (player < bot) { socket.emit('toast_err', `🎲 Вы проиграли... ${player} < ${bot}`); }
    else { user.stars += 50; socket.emit('toast_ok', `🎲 Ничья! ${player} = ${bot}`); }
    await user.save();
    io.to(user.phone).emit('user_updated', user.toObject());
  });

  socket.on('open_container', async ({ phone }) => {
    const user = await User.findOne({ phone });
    if (!user || user.stars < 500) return socket.emit('toast_err', 'Недостаточно Stars (нужно 500)');
    user.stars -= 500;
    user.gamesPlayed += 1;
    const nft = NFT_LIST[Math.floor(Math.random() * NFT_LIST.length)];
    const gift = { id: Date.now().toString(), name: nft.name, emoji: nft.emoji, bg: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 100%)', bgName: 'Winter', image: nft.image, number: Math.floor(1 + Math.random() * 9999), from: 'Контейнер' };
    user.gifts.unshift(gift);
    await user.save();
    io.to(user.phone).emit('user_updated', user.toObject());
    socket.emit('toast_ok', `🎁 Вы выиграли: ${nft.name}!`);
  });

  socket.on('buy_battle_pass', async ({ phone, premium }) => {
    const user = await User.findOne({ phone });
    if (!user) return;
    if (premium) {
      if (user.stars < 10000) return socket.emit('toast_err', 'Недостаточно Stars (нужно 10000)');
      user.stars -= 10000;
      user.battlePassPremium = true;
    }
    await user.save();
    io.to(user.phone).emit('user_updated', user.toObject());
    socket.emit('toast_ok', premium ? 'Премиум Батл Пасс куплен!' : 'Батл Пасс куплен!');
  });

  socket.on('claim_battle_pass', async ({ phone }) => {
    const user = await User.findOne({ phone });
    if (!user) return;
    if (user.battlePassClaimed) return socket.emit('toast_err', 'Вы уже забрали награду сегодня!');
    user.stars += user.battlePassPremium ? 2000 : 1000;
    user.battlePassClaimed = true;
    await user.save();
    io.to(user.phone).emit('user_updated', user.toObject());
    socket.emit('toast_ok', `🎁 Вы получили ${user.battlePassPremium ? 2000 : 1000} Stars!`);
  });

  socket.on('activate_promo', async ({ phone, code }) => {
    const promo = await PromoCode.findOne({ code: code.toUpperCase() });
    if (!promo) return socket.emit('toast_err', 'Промокод не найден');
    if (promo.usedBy.includes(phone)) return socket.emit('toast_err', 'Вы уже активировали');
    if (promo.usedBy.length >= promo.maxActivations) return socket.emit('toast_err', 'Лимит активаций исчерпан');
    const user = await User.findOne({ phone });
    user.stars += promo.stars;
    user.ton += promo.ton;
    promo.usedBy.push(phone);
    await promo.save();
    await user.save();
    io.to(user.phone).emit('user_updated', user.toObject());
    socket.emit('toast_ok', `Промокод активирован! +${promo.stars} ⭐ +${promo.ton} 💎`);
  });

  socket.on('admin_check', (p) => { if (p === 'misha777') socket.emit('admin_ok'); else socket.emit('toast_err', 'Неверный пароль'); });
  socket.on('admin_give', async ({ adminPass, targetUsername, stars, ton }) => {
    if (adminPass !== 'misha777') return;
    const target = await User.findOne({ username: new RegExp(`^${targetUsername.replace(/^@/, '')}$`, 'i') });
    if (target) { target.stars += (Number(stars)||0); target.ton += (Number(ton)||0); await target.save(); io.to(target.phone).emit('user_updated', target.toObject()); }
  });
  socket.on('admin_freeze', async ({ adminPass, targetUsername, freeze, duration }) => {
    if (adminPass !== 'misha777') return;
    const target = await User.findOne({ username: new RegExp(`^${targetUsername.replace(/^@/, '')}$`, 'i') });
    if (!target) return;
    if (freeze) {
      target.frozen = true;
      target.frozenUntil = (duration && duration > 0) ? new Date(Date.now() + duration * 60 * 1000) : null;
    } else {
      target.frozen = false;
      target.frozenUntil = null;
    }
    await target.save();
    socket.emit('toast_ok', freeze ? `❄️ @${target.username} заморожен` : `✅ @${target.username} разморожен`);
  });
  socket.on('admin_ban', async ({ adminPass, targetUsername, reason }) => {
    if (adminPass !== 'misha777') return;
    const target = await User.findOne({ username: new RegExp(`^${targetUsername.replace(/^@/, '')}$`, 'i') });
    if (target) { target.banned = true; target.banReason = reason; await target.save(); io.to(target.phone).emit('banned'); }
  });
  socket.on('admin_abuse', async ({ adminPass }) => {
    if (adminPass !== 'misha777') return socket.emit('toast_err', 'Неверный пароль');
    const allUsers = await User.find({});
    for (const u of allUsers) {
      const gift = { id: Date.now().toString() + Math.random(), name: 'Подарок Админа', emoji: '🎁', bg: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)', bgName: 'Abuse', number: Math.floor(1 + Math.random() * 9999), from: '👑 Админ Абьюз' };
      u.gifts.unshift(gift);
      await u.save();
    }
    io.emit('admin_abuse_started', '🚨 ВНИМАНИЕ! АДМИН АБЬЮЗ! ВСЕМ ВЫДАНЫ ПОДАРКИ! 🚨');
    socket.emit('toast_ok', 'Админ-абьюз запущен!');
  });
  socket.on('admin_toggle_maintenance', async ({ adminPass }) => {
    if (adminPass !== 'misha777') return socket.emit('toast_err', 'Неверный пароль');
    isMaintenanceMode = !isMaintenanceMode;
    io.emit('maintenance_status', isMaintenanceMode);
    socket.emit('toast_ok', isMaintenanceMode ? 'Режим обновления ВКЛ' : 'Режим обновления ВЫКЛ');
  });
  socket.on('admin_create_promo', async ({ adminPass, code, stars, ton, maxActivations }) => {
    if (adminPass !== 'misha777') return socket.emit('toast_err', 'Неверный пароль');
    try {
      const promo = await PromoCode.create({ code: code.toUpperCase(), stars: Number(stars)||0, ton: Number(ton)||0, maxActivations: Number(maxActivations)||1, createdBy: 'admin' });
      socket.emit('toast_ok', `Промокод ${promo.code} создан (${promo.maxActivations} активаций)`);
    } catch (e) { socket.emit('toast_err', 'Промокод уже существует'); }
  });
  socket.on('admin_set_role', async ({ adminPass, targetUsername, role }) => {
    if (adminPass !== 'misha777') return;
    const target = await User.findOne({ username: new RegExp(`^${targetUsername.replace(/^@/, '')}$`, 'i') });
    if (!target) return;
    target.role = role;
    await target.save();
    socket.emit('toast_ok', `Роль @${target.username} → ${role}`);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('MissGram New Year 2027 running on ' + PORT));
