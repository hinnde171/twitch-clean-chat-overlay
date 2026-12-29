import { EventEmitter } from 'node:events';

const MAX_BUFFER_SIZE = 120;

const TEST_SAMPLES = [
  {
    displayName: 'StreamerPro',
    login: 'streamerpro',
    color: '#d97724',
    text: 're',
    badges: { broadcaster: true, subscriber: true },
  },
  {
    displayName: 'StreamerPro',
    login: 'streamerpro',
    color: '#d97724',
    text: 'ку',
    badges: { broadcaster: true, subscriber: true },
  },
  {
    displayName: 'ViewerAlex',
    login: 'vieweralex',
    color: '#63b868',
    text: 'ку',
    badges: { vip: true, subscriber: true },
  },
  {
    displayName: 'StreamerPro',
    login: 'streamerpro',
    color: '#d97724',
    text: 'Всем привет! Начинаем стрим, залетайте в чат 🔥',
    badges: { broadcaster: true, subscriber: true },
  },
  {
    displayName: 'ViewerAlex',
    login: 'vieweralex',
    color: '#63b868',
    text: 'Я ТУТ',
    badges: { vip: true, subscriber: true },
  },
  {
    displayName: 'KotoStreamer',
    login: 'kotostreamer',
    color: '#00e58f',
    text: 'Найс катка вообще 🔥',
    badges: { moderator: true, subscriber: true },
  },
  {
    displayName: 'NeonSamurai',
    login: 'neonsamurai',
    color: '#ff6b6b',
    text: 'А какой у тебя сенс и DPI? Можно глянуть https://twitch.tv',
    badges: { subscriber: true },
    firstMsg: true,
  },
  {
    displayName: 'LunaWave',
    login: 'lunawave',
    color: '#4cc9f0',
    text: 'Привет всем в чате! Это сообщение выделено за баллы канала ✨',
    badges: { subscriber: true, founder: true },
    highlighted: true,
  },
  {
    displayName: 'PixelPanda',
    login: 'pixelpanda',
    color: '#c084fc',
    text: 'Согласен на все 100%',
    badges: { vip: true },
    reply: {
      parentMsgId: 'demo-parent',
      parentDisplayName: 'KotoStreamer',
      parentMsgBody: 'Найс катка вообще 🔥',
    },
  },
  {
    displayName: 'VortexGG',
    login: 'vortexgg',
    color: '#f72585',
    text: 'улыбается и машет чату',
    isAction: true,
    badges: { subscriber: true },
  },
  {
    displayName: 'Nightbot',
    login: 'nightbot',
    color: '#38bdf8',
    text: '!commands — список доступных команд чата',
    badges: { moderator: true },
  },
  {
    displayName: 'Dima_Twitch',
    login: 'dima_twitch',
    color: '#ffd166',
    text: 'Kappa LUL',
    twitchEmotes: [
      { id: '25', start: 0, end: 4 },
      { id: '425618', start: 6, end: 8 },
    ],
    badges: { subscriber: true, bits: true },
  },
];

function makeEmptyBadges(overrides = {}) {
  return {
    broadcaster: false,
    moderator: false,
    vip: false,
    subscriber: false,
    founder: false,
    partner: false,
    bits: false,
    staff: false,
    raw: {},
    ...overrides,
  };
}

export class ChatEngine extends EventEmitter {
  constructor({ maxBuffer = MAX_BUFFER_SIZE } = {}) {
    super();
    this.maxBuffer = maxBuffer;
    this.messages = [];
    this.demoTimer = null;
    this.demoIndex = 0;
    this.testCounter = 0;
  }

  getMessages() {
    return [...this.messages];
  }

  isDemoRunning() {
    return this.demoTimer !== null;
  }

  addMessage(msg) {
    if (!msg || typeof msg !== 'object') return null;
    const entry = {
      ...msg,
      id: msg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Number.isFinite(msg.timestamp) ? msg.timestamp : Date.now(),
      isSystem: Boolean(msg.isSystem),
      isTest: Boolean(msg.isTest),
    };
    this.messages.push(entry);
    if (this.messages.length > this.maxBuffer) {
      this.messages.splice(0, this.messages.length - this.maxBuffer);
    }
    this.emit('message', entry);
    return entry;
  }

  addSystemEvent(evt) {
    if (!evt || typeof evt !== 'object') return null;
    return this.addMessage({
      ...evt,
      isSystem: true,
    });
  }

  deleteMessage(messageId) {
    if (!messageId) return false;
    const idx = this.messages.findIndex((m) => m.id === messageId);
    if (idx !== -1) {
      this.messages.splice(idx, 1);
    }
    this.emit('delete_message', { messageId });
    return idx !== -1;
  }

  clearUserMessages({ userId = '', login = '' } = {}) {
    const cleanLogin = String(login || '').toLowerCase();
    const cleanUserId = String(userId || '');
    if (!cleanLogin && !cleanUserId) return;

    this.messages = this.messages.filter((m) => {
      if (cleanUserId && m.userId && m.userId === cleanUserId) return false;
      if (cleanLogin && m.login && m.login.toLowerCase() === cleanLogin) return false;
      return true;
    });
    this.emit('clear_user', { userId: cleanUserId, login: cleanLogin });
  }

  clearAll() {
    this.messages = [];
    this.emit('clear_all', { clearedAt: Date.now() });
  }

  sendTestMessage(options = {}) {
    this.testCounter += 1;
    const type = options.type || 'cycle';
    const now = Date.now();
    const id = `test-${now}-${this.testCounter}`;

    if (type === 'custom' && typeof options.text === 'string' && options.text.trim()) {
      const displayName = String(options.displayName || 'TestUser').trim().slice(0, 32) || 'TestUser';
      return this.addMessage({
        id,
        userId: `test-${displayName.toLowerCase()}`,
        login: displayName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'testuser',
        displayName,
        color: options.color || '#9146ff',
        badges: makeEmptyBadges(options.badges || {}),
        twitchEmotes: [],
        text: options.text.trim().slice(0, 500),
        isAction: Boolean(options.isAction),
        firstMsg: Boolean(options.firstMsg),
        highlighted: Boolean(options.highlighted),
        reply: null,
        timestamp: now,
        isSystem: false,
        isTest: true,
      });
    }

    if (type === 'screenshot-pack') {
      const pack = TEST_SAMPLES.slice(0, 5);
      return pack.map((sample, i) =>
        this.addMessage({
          id: `${id}-${i}`,
          userId: `test-${sample.login}`,
          login: sample.login,
          displayName: sample.displayName,
          color: sample.color,
          badges: makeEmptyBadges(sample.badges),
          twitchEmotes: sample.twitchEmotes || [],
          text: sample.text,
          isAction: Boolean(sample.isAction),
          firstMsg: Boolean(sample.firstMsg),
          highlighted: Boolean(sample.highlighted),
          reply: sample.reply || null,
          timestamp: now + i,
          isSystem: false,
          isTest: true,
        }),
      );
    }

    let sample;
    if (type === 'short') sample = TEST_SAMPLES[1];
    else if (type === 'long') sample = TEST_SAMPLES[3];
    else if (type === 'mod') sample = TEST_SAMPLES[5];
    else if (type === 'first') sample = TEST_SAMPLES[6];
    else if (type === 'highlight') sample = TEST_SAMPLES[7];
    else if (type === 'reply') sample = TEST_SAMPLES[8];
    else if (type === 'action') sample = TEST_SAMPLES[9];
    else if (type === 'command') sample = TEST_SAMPLES[10];
    else if (type === 'emotes') sample = TEST_SAMPLES[11];
    else if (type === 'system') {
      return this.addSystemEvent({
        id,
        kind: 'sub',
        displayName: 'LunaWave',
        login: 'lunawave',
        color: '#9146ff',
        text: 'LunaWave подписался(лась) на канал (Tier 1)!',
        timestamp: now,
        isTest: true,
      });
    } else {
      sample = TEST_SAMPLES[this.demoIndex % TEST_SAMPLES.length];
      this.demoIndex += 1;
    }

    return this.addMessage({
      id,
      userId: `test-${sample.login}`,
      login: sample.login,
      displayName: sample.displayName,
      color: sample.color,
      badges: makeEmptyBadges(sample.badges),
      twitchEmotes: sample.twitchEmotes ? sample.twitchEmotes.map((e) => ({ ...e })) : [],
      text: sample.text,
      isAction: Boolean(sample.isAction),
      firstMsg: Boolean(sample.firstMsg),
      highlighted: Boolean(sample.highlighted),
      reply: sample.reply ? { ...sample.reply } : null,
      timestamp: now,
      isSystem: false,
      isTest: true,
    });
  }

  startDemo(intervalMs = 1800) {
    if (this.demoTimer) return true;
    this.sendTestMessage({ type: 'cycle' });
    this.demoTimer = setInterval(() => {
      this.sendTestMessage({ type: 'cycle' });
    }, Math.max(500, intervalMs));
    this.demoTimer.unref?.();
    this.emit('demo', { running: true });
    return true;
  }

  stopDemo() {
    if (!this.demoTimer) return false;
    clearInterval(this.demoTimer);
    this.demoTimer = null;
    this.emit('demo', { running: false });
    return false;
  }

  dispose() {
    this.stopDemo();
  }
}
