<!DOCTYPE html>
<html lang="ru" data-theme="newyear">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MissGram — С Новым 2027 годом!</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <canvas id="snowCanvas"></canvas>

  <!-- Экран блокировки аккаунта -->
  <div id="banScreen" class="ban-overlay hidden">
    <div class="ban-card">
      <div class="ban-icon">⛔</div>
      <h2>Аккаунт заблокирован</h2>
      <p id="banText">Ваш аккаунт был заблокирован администрацией MissGram по причине нарушений правил платформы</p>
      <div class="ban-sub">Служба безопасности MissGram</div>
    </div>
  </div>

  <!-- Пуш-уведомление с кодом / сообщениями / подарками -->
  <div id="pushBanner" class="push-toast hidden" role="alert">
    <div class="push-ico">📩</div>
    <div class="push-txt">
      <div id="pushTitle" class="push-title">SMS от MissGram 2027</div>
      <div id="pushBody" class="push-body">Ваш код: 00000</div>
    </div>
    <button type="button" id="pushCloseBtn" class="x-btn">✕</button>
  </div>

  <!-- Авторизация: Номер -> Код в пуше -> 2FA -> Профиль и галерея -->
  <div id="authModal" class="overlay">
    <div class="card-box auth-card">
      <div class="auth-hero">
        <span class="ny-badge">🎅 С Новым 2027 годом! 🎄</span>
        <div class="plane-ico">✈️</div>
        <h2>MissGram 2027</h2>
        <p id="authSubtitle">Введите любой номер телефона — код придёт в пуше</p>
      </div>

      <div id="authStepPhone" class="card-body">
        <label class="lbl">Номер телефона</label>
        <input type="tel" id="phoneInput" class="inp" placeholder="+7 999 000-20-27" autocomplete="off" />
        <button type="button" id="getCodeBtn" class="btn-blue">Получить код в пуш-уведомлении 📩</button>
      </div>

      <div id="authStepCode" class="card-body hidden">
        <div class="info-box">Код отправлен на <b id="phoneShown"></b> — посмотрите пуш-уведомление сверху</div>
        <label class="lbl">Введите 5-значный код</label>
        <input type="text" id="codeInput" class="inp code-inp" placeholder="12345" maxlength="5" inputmode="numeric" />
        <div id="codeError" class="err-txt hidden">Код не совпадает. Посмотрите пуш сверху!</div>
        <button type="button" id="checkCodeBtn" class="btn-blue">Подтвердить код</button>
        <button type="button" id="changePhoneBtn" class="btn-link">Назад к номеру</button>
      </div>

      <div id="authStep2FA" class="card-body hidden">
        <div class="info-box">🔐 Включена двухфакторная аутентификация (2FA)</div>
        <label class="lbl">Введите пароль 2FA</label>
        <input type="password" id="twoFaInput" class="inp" placeholder="Ваш пароль 2FA" />
        <div id="twoFaError" class="err-txt hidden">Неверный пароль 2FA!</div>
        <button type="button" id="check2FaBtn" class="btn-blue">Войти с 2FA</button>
      </div>

      <div id="authStepProfile" class="card-body hidden">
        <div class="av-pick-row">
          <div id="authAvBox" class="av-circle lg">🎅</div>
          <div class="av-pick-col">
            <label class="btn-blue small-btn">
              🖼️ Выбрать из галереи
              <input type="file" id="authGalleryFile" accept="image/*" hidden />
            </label>
            <button type="button" id="authResetAvBtn" class="btn-ghost">Сбросить фото</button>
          </div>
        </div>
        <div id="authEmojiList" class="emoji-bar"></div>

        <label class="lbl">Ваше имя</label>
        <input type="text" id="nameInput" class="inp" placeholder="Например: Миша" maxlength="24" />

        <label class="lbl">@username</label>
        <input type="text" id="userInput" class="inp" placeholder="misha2027" maxlength="20" />

        <button type="button" id="enterAppBtn" class="btn-blue">Войти — С Новым 2027 годом! 🎄</button>
      </div>
    </div>
  </div>

  <!-- Боковое меню Telegram -->
  <div id="drawerModal" class="overlay hidden">
    <div class="drawer">
      <div class="drawer-head">
        <div class="drawer-top">
          <div id="drawerAv" class="av-circle lg">🎅</div>
          <button type="button" id="themeQuickBtn" class="round-light" title="Сменить тему">🎨</button>
        </div>
        <div id="drawerName" class="drawer-name">Гость</div>
        <div id="drawerVerifyText" class="verify-note hidden">Этот аккаунт верефицирован компанией MissGram</div>
        <div id="drawerPhone" class="drawer-phone">+7 ••• ••• •• ••</div>
        <div class="drawer-wallets">
          <span class="wallet-pill">⭐ <b id="drawerStars">0</b></span>
          <span class="wallet-pill">💎 <b id="drawerTon">0</b> TON</span>
          <span class="wallet-pill">🎁 <b id="drawerNftCount">0</b> NFT</span>
        </div>
        <div class="drawer-ny">🎅 С Новым 2027 годом! 🎄</div>
      </div>
      <div class="drawer-items">
        <button type="button" id="goSavedBtn" class="d-btn"><span>🔖</span> Избранное</button>
        <button type="button" id="goNftBtn" class="d-btn"><span>🎁</span> Мои NFT и Подарки 2027</button>
        <button type="button" id="goSettingsBtn" class="d-btn"><span>⚙️</span> Настройки, Темы, 2FA и Админка</button>
        <button type="button" id="fireworksBtn" class="d-btn"><span>🎆</span> Запустить салют 2027</button>
        <button type="button" id="toggleSnowBtn" class="d-btn"><span>❄️</span> Снегопад: <b id="snowStatus">Вкл</b></button>
        <button type="button" id="toggleSoundBtn" class="d-btn"><span>🔔</span> Звуки/пуши: <b id="soundStatus">Вкл</b></button>
        <button type="button" id="logoutAccountBtn" class="d-btn red-txt"><span>🚪</span> Выйти</button>
      </div>
    </div>
  </div>

  <!-- Подарки 2027 + Коллекция NFT -->
  <div id="giftsModal" class="overlay hidden">
    <div class="card-box wide-card">
      <div class="card-head">
        <div>
          <h3>🎁 Подарки 2027 и мои NFT</h3>
          <small>Звёзды: <b id="modalStars">0</b> ⭐ • TON: <b id="modalTon">0</b> 💎</small>
        </div>
        <button type="button" class="round-btn" data-close-modal="giftsModal">✕</button>
      </div>
      <div class="card-body scroll-box">
        <div id="giftAlertBox" class="ok-banner hidden"></div>
        <h4 class="sec-h">🎅 Ежедневный новогодний ивент</h4>
        <div id="giftsGrid" class="gifts-grid"></div>
        <h4 class="sec-h mt-12">💎 Мои NFT (<span id="myNftCountLabel">0</span>)</h4>
        <div id="myNftsList" class="nft-chips"></div>
      </div>
    </div>
  </div>

  <!-- Настройки: Темы + Галерея аватара + 2FA + Админка (misha777) -->
  <div id="settingsModal" class="overlay hidden">
    <div class="card-box wide-card">
      <div class="card-head">
        <div>
          <h3>⚙️ Настройки MissGram 2027</h3>
          <small>Темы, профиль, галерея, 2FA и админ-панель</small>
        </div>
        <button type="button" class="round-btn" data-close-modal="settingsModal">✕</button>
      </div>
      <div class="card-body scroll-box">
        <div class="block-sec">
          <h4>🎨 Темы оформления</h4>
          <div id="themeGrid" class="theme-grid">
            <button type="button" class="theme-btn" data-set-theme="dark">🌙 Тёмная</button>
            <button type="button" class="theme-btn" data-set-theme="light">☀️ Светлая</button>
            <button type="button" class="theme-btn" data-set-theme="gold">👑 Золотая</button>
            <button type="button" class="theme-btn" data-set-theme="green">🍀 Зелёная</button>
            <button type="button" class="theme-btn" data-set-theme="pink">🌸 Розовая</button>
            <button type="button" class="theme-btn" data-set-theme="newyear">🎅 Новогодняя</button>
          </div>
        </div>

        <div class="block-sec">
          <h4>🖼️ Профиль и аватар из галереи</h4>
          <div id="setVerifyBox" class="verify-badge-box hidden">
            <span class="red-plane">✈</span> Этот аккаунт верефицирован компанией MissGram
          </div>
          <div class="av-pick-row">
            <div id="setAvBox" class="av-circle lg">🎅</div>
            <label class="btn-blue small-btn">
              📁 Из галереи
              <input type="file" id="setGalleryFile" accept="image/*" hidden />
            </label>
          </div>
          <div id="setEmojiList" class="emoji-bar"></div>
          <input type="text" id="setNameInp" class="inp mt-8" placeholder="Имя" />
          <button type="button" id="saveProfileBtn" class="btn-blue mt-8">Сохранить профиль</button>
        </div>

        <div class="block-sec">
          <h4>🔐 Двухфакторная аутентификация (2FA)</h4>
          <input type="password" id="set2FaInp" class="inp mt-6" placeholder="Пароль 2FA (пусто = выкл)" />
          <div id="twoFaInfo" class="ok-txt mt-6"></div>
          <button type="button" id="save2FaBtn" class="btn-blue mt-8">Сохранить 2FA</button>
        </div>

        <div class="block-sec admin-sec">
          <h4>🛡️ Админ-панель (пароль: misha777)</h4>
          <div id="adminLoginWrap">
            <div class="row-flex mt-6">
              <input type="password" id="adminPassInp" class="inp" placeholder="Введите пароль..." />
              <button type="button" id="adminAuthBtn" class="btn-blue auto-w">Войти</button>
            </div>
            <div id="adminPassErr" class="err-txt hidden">Неверный пароль!</div>
          </div>

          <div id="adminToolsWrap" class="hidden">
            <div class="ok-txt">✅ Админ-доступ открыт (Создатель 2027)</div>

            <label class="lbl">📢 Мегафон (баннер всем)</label>
            <div class="row-flex">
              <input type="text" id="adminPushInp" class="inp" value="🎄 С Новым 2027 годом от Создателя MissGram!" />
              <button type="button" id="adminSendPushBtn" class="btn-blue auto-w">Всем</button>
            </div>

            <label class="lbl">📌 Закреплённый текст сверху</label>
            <div class="row-flex">
              <input type="text" id="adminPinInp" class="inp" value="🎄 С Новым 2027 годом! Отличного настроения!" />
              <button type="button" id="adminSavePinBtn" class="btn-blue auto-w">Закрепить</button>
            </div>

            <div class="grid-2 mt-8">
              <button type="button" id="adminGiftAllBtn" class="btn-ghost">🎁 +100 ⭐ всем</button>
              <button type="button" id="adminClearNyBtn" class="btn-ghost">🧹 Очистить чат 2027</button>
            </div>

            <label class="lbl mt-8">💎 Выдать / списать Звёзды, TON и NFT игроку</label>
            <select id="adminUserSelect" class="inp"></select>
            <div class="row-flex mt-6">
              <input type="number" id="adminStarsInp" class="inp" placeholder="⭐ Звёзды" />
              <input type="number" step="0.1" id="adminTonInp" class="inp" placeholder="💎 TON" />
            </div>
            <select id="adminNftSelect" class="inp mt-6"></select>
            <button type="button" id="adminGiveAssetsBtn" class="btn-blue mt-6">Выдать выбранному игроку</button>

            <label class="lbl mt-8">👥 Управление пользователями (Верификация / Бан / Кик)</label>
            <div id="adminUsersWrap" class="users-adm mt-6"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Основной мессенджер в стиле Telegram -->
  <div id="appShell" class="tg-app hidden">
    <aside id="leftPane" class="tg-left">
      <div class="tg-top">
        <button type="button" id="burgerBtn" class="round-btn" title="Меню">☰</button>
        <input type="text" id="searchInp" class="search-inp" placeholder="Поиск" />
      </div>
      <div class="ny-bar">
        <span>🎅 С Новым 2027 годом!</span>
        <span id="timer2027">00д 00ч 00м</span>
      </div>
      <div class="tabs-row" id="tabsBar">
        <button type="button" class="tab-b active" data-tab="all">Все</button>
        <button type="button" class="tab-b" data-tab="channels">Каналы</button>
        <button type="button" class="tab-b" data-tab="dm">Личные</button>
      </div>
      <div id="chatsList" class="chats-list"></div>
    </aside>

    <main class="tg-right">
      <header class="tg-head">
        <button type="button" id="mobBackBtn" class="round-btn mob-only">←</button>
        <div id="headAv" class="av-circle">🎄</div>
        <div class="head-meta">
          <div id="headTitle" class="head-title">🎄 С Новым 2027 годом!</div>
          <div id="headSub" class="head-sub">в сети • С Новым 2027 годом!</div>
        </div>
        <button type="button" id="headGiftsBtn" class="ny-pill-btn">🎁 2027</button>
      </header>

      <div class="pin-strip">
        <span class="pin-line"></span>
        <div class="pin-txt-wrap">
          <div class="pin-lbl">Закреплено • 🎅 С 2027 годом!</div>
          <div id="pinText" class="pin-val">🎄 С Новым 2027 годом! Открывай подарки, меняй темы и собирай NFT!</div>
        </div>
      </div>

      <div id="announceBar" class="announce-bar hidden"></div>
      <div id="messagesList" class="messages-list"></div>

      <div id="stickersPanel" class="stickers-panel hidden">
        <div class="st-row">
          <button type="button" class="st-btn" data-st="🎄✨">🎄✨</button>
          <button type="button" class="st-btn" data-st="🎅🎁">🎅🎁</button>
          <button type="button" class="st-btn" data-st="🥂2027">🥂2027</button>
          <button type="button" class="st-btn" data-st="⛄❄️">⛄❄️</button>
          <button type="button" class="st-btn" data-st="🎆🎉">🎆🎉</button>
          <button type="button" class="st-btn" data-st="🎲">🎲</button>
          <button type="button" class="st-btn" data-st="🎰">🎰</button>
        </div>
      </div>

      <div id="draftPanel" class="draft-panel hidden">
        <span id="draftTxt"></span>
        <button type="button" id="cancelDraftBtn" class="round-btn">✕</button>
      </div>

      <form id="msgForm" class="composer">
        <button type="button" id="stToggleBtn" class="round-btn" title="Стикеры и игры">😊</button>
        <label class="round-btn" title="Фото из галереи">
          📎
          <input type="file" id="chatPhotoInput" accept="image/*" hidden />
        </label>
        <button type="button" id="vanishBtn" class="round-btn" title="Исчезающее (10 сек)">⏱️</button>
        <input type="text" id="msgInp" class="comp-inp" placeholder="Сообщение — С Новым 2027 годом!..." autocomplete="off" />
        <button type="button" id="micRecBtn" class="round-btn" title="Голосовое">🎤</button>
        <button type="submit" class="send-btn">➤</button>
      </form>
    </main>
  </div>

  <script src="/socket.io/socket.io.js"></script>
  <script src="script.js"></script>
</body>
</html>
  
