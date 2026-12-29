import { EventEmitter } from 'node:events';
import { normalizeChannel } from './config.js';

const HEARTBEAT_INTERVAL_MS = 4 * 60 * 1000;
const HEARTBEAT_TIMEOUT_MS = 15 * 1000;
const MAX_BACKOFF_MS = 30 * 1000;
const ACTION_RE = /^\x01ACTION ([\s\S]*)\x01$/;

export function unescapeTagValue(str) {
  if (typeof str !== 'string' || !str) return '';
  let out = '';
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === '\\' && i + 1 < str.length) {
      const next = str[i + 1];
      if (next === 's') out += ' ';
      else if (next === ':') out += ';';
      else if (next === '\\') out += '\\';
      else if (next === 'r') out += '\r';
      else if (next === 'n') out += '\n';
      else out += next;
      i += 1;
    } else {
      out += ch;
    }
  }
  return out;
}

export function extractBadges(badgesStr) {
  const flags = {
    broadcaster: false,
    moderator: false,
    vip: false,
    subscriber: false,
    founder: false,
    partner: false,
    bits: false,
    staff: false,
  };
  const raw = {};
  if (typeof badgesStr !== 'string' || !badgesStr) {
    return { ...flags, raw };
  }

  for (const part of badgesStr.split(',')) {
    if (!part) continue;
    const slashIdx = part.indexOf('/');
    const name = slashIdx === -1 ? part : part.slice(0, slashIdx);
    const version = slashIdx === -1 ? '1' : part.slice(slashIdx + 1);
    if (!name) continue;
    raw[name] = version;
    if (name === 'broadcaster') flags.broadcaster = true;
    else if (name === 'moderator') flags.moderator = true;
    else if (name === 'vip') flags.vip = true;
    else if (name === 'subscriber') flags.subscriber = true;
    else if (name === 'founder') {
      flags.founder = true;
      flags.subscriber = true;
    } else if (name === 'partner') flags.partner = true;
    else if (name === 'bits' || name === 'bits-leader') flags.bits = true;
    else if (name === 'staff' || name === 'admin' || name === 'global_mod') flags.staff = true;
  }

  return { ...flags, raw };
}

export function parseEmotesTag(emotesStr) {
  if (typeof emotesStr !== 'string' || !emotesStr) return [];
  const ranges = [];
  for (const group of emotesStr.split('/')) {
    if (!group) continue;
    const colonIdx = group.indexOf(':');
    if (colonIdx === -1) continue;
    const id = group.slice(0, colonIdx);
    const positions = group.slice(colonIdx + 1);
    if (!id || !positions) continue;
    for (const pos of positions.split(',')) {
      const dashIdx = pos.indexOf('-');
      if (dashIdx === -1) continue;
      const start = Number(pos.slice(0, dashIdx));
      const end = Number(pos.slice(dashIdx + 1));
      if (Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end >= start) {
        ranges.push({ id, start, end });
      }
    }
  }
  ranges.sort((a, b) => a.start - b.start);
  return ranges;
}

function formatUserNotice(tags) {
  const msgId = tags['msg-id'] || '';
  const displayName = tags['display-name'] || tags.login || 'Кто-то';
  const sysMsg = tags['system-msg'] || '';

  if (msgId === 'sub') {
    return { kind: 'sub', text: sysMsg || `${displayName} оформил(а) подписку!` };
  }
  if (msgId === 'resub') {
    const months = tags['msg-param-cumulative-months'] || '';
    return {
      kind: 'resub',
      text: sysMsg || `${displayName} продлил(а) подписку${months ? ` (${months} мес.)` : ''}!`,
    };
  }
  if (msgId === 'subgift') {
    const recipient = tags['msg-param-recipient-display-name'] || tags['msg-param-recipient-user-name'] || '';
    return {
      kind: 'subgift',
      text: sysMsg || `${displayName} подарил(а) подписку${recipient ? ` @${recipient}` : ''}!`,
    };
  }
  if (msgId === 'submysterygift') {
    const count = tags['msg-param-mass-gift-count'] || '';
    return {
      kind: 'subgift',
      text: sysMsg || `${displayName} подарил(а) ${count || 'несколько'} подписок!`,
    };
  }
  if (msgId === 'raid') {
    const viewers = tags['msg-param-viewerCount'] || '';
    return {
      kind: 'raid',
      text: sysMsg || `${displayName} запустил(а) рейд${viewers ? ` (${viewers} зр.)` : ''}!`,
    };
  }
  return null;
}

export function parseIrcLine(rawLine) {
  if (typeof rawLine !== 'string') return null;
  let rest = rawLine.replace(/[\r\n]+$/g, '');
  if (!rest) return null;

  const tags = {};
  if (rest.startsWith('@')) {
    const spaceIdx = rest.indexOf(' ');
    if (spaceIdx === -1) return null;
    const rawTags = rest.slice(1, spaceIdx);
    rest = rest.slice(spaceIdx + 1);
    for (const pair of rawTags.split(';')) {
      if (!pair) continue;
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) {
        tags[pair] = '';
      } else {
        const key = pair.slice(0, eqIdx);
        const val = pair.slice(eqIdx + 1);
        tags[key] = unescapeTagValue(val);
      }
    }
  }

  let prefix = '';
  let nick = '';
  if (rest.startsWith(':')) {
    const spaceIdx = rest.indexOf(' ');
    if (spaceIdx === -1) return null;
    prefix = rest.slice(1, spaceIdx);
    rest = rest.slice(spaceIdx + 1);
    const bangIdx = prefix.indexOf('!');
    nick = bangIdx !== -1 ? prefix.slice(0, bangIdx) : prefix;
  }

  rest = rest.trimStart();
  const cmdSpaceIdx = rest.indexOf(' ');
  const command = cmdSpaceIdx === -1 ? rest : rest.slice(0, cmdSpaceIdx);
  let paramsPart = cmdSpaceIdx === -1 ? '' : rest.slice(cmdSpaceIdx + 1);

  const params = [];
  while (paramsPart.length > 0) {
    paramsPart = paramsPart.trimStart();
    if (!paramsPart) break;
    if (paramsPart.startsWith(':')) {
      params.push(paramsPart.slice(1));
      break;
    }
    const nextSpace = paramsPart.indexOf(' ');
    if (nextSpace === -1) {
      params.push(paramsPart);
      break;
    }
    params.push(paramsPart.slice(0, nextSpace));
    paramsPart = paramsPart.slice(nextSpace + 1);
  }

  const parsed = { tags, prefix, nick, command, params };

  if (command === 'ROOMSTATE') {
    const roomChannel = (params[0] || '').replace(/^#/, '').toLowerCase();
    const roomId = tags['room-id'] || '';
    if (roomId) {
      parsed.roomState = { channel: roomChannel, roomId };
    }
  } else if (command === 'PRIVMSG') {
    const login = (nick || '').toLowerCase();
    const displayName = tags['display-name'] || nick || login;
    const rawText = params[1] || '';
    const actionMatch = rawText.match(ACTION_RE);
    const isAction = Boolean(actionMatch);
    const text = isAction ? actionMatch[1] : rawText;

    const replyParentId = tags['reply-parent-msg-id'] || '';
    const reply = replyParentId
      ? {
          parentMsgId: replyParentId,
          parentDisplayName: tags['reply-parent-display-name'] || tags['reply-parent-user-login'] || '',
          parentMsgBody: tags['reply-parent-msg-body'] || '',
        }
      : null;

    const tsRaw = Number(tags['tmi-sent-ts']);
    const timestamp = Number.isFinite(tsRaw) && tsRaw > 0 ? tsRaw : Date.now();

    parsed.chatMessage = {
      id: tags.id || `msg-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
      userId: tags['user-id'] || '',
      login,
      displayName,
      color: tags.color || '',
      badges: extractBadges(tags.badges || ''),
      twitchEmotes: parseEmotesTag(tags.emotes || ''),
      text,
      isAction,
      firstMsg: tags['first-msg'] === '1',
      highlighted: tags['msg-id'] === 'highlighted-message',
      reply,
      timestamp,
      isSystem: false,
      isTest: false,
    };
  } else if (command === 'CLEARMSG') {
    parsed.deleteMessage = {
      messageId: tags['target-msg-id'] || '',
    };
  } else if (command === 'CLEARCHAT') {
    const targetLogin = (params[1] || '').trim().toLowerCase();
    const targetUserId = tags['target-user-id'] || '';
    parsed.clearChat = {
      userId: targetUserId,
      login: targetLogin,
      clearAll: !targetLogin && !targetUserId,
    };
  } else if (command === 'USERNOTICE') {
    const info = formatUserNotice(tags);
    if (info) {
      const tsRaw = Number(tags['tmi-sent-ts']);
      const timestamp = Number.isFinite(tsRaw) && tsRaw > 0 ? tsRaw : Date.now();
      parsed.systemEvent = {
        id: tags.id || `sys-${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
        kind: info.kind,
        displayName: tags['display-name'] || tags.login || 'Twitch',
        login: (tags.login || '').toLowerCase(),
        color: tags.color || '#9146ff',
        text: info.text,
        userNote: params[1] || '',
        timestamp,
        isSystem: true,
        isTest: false,
      };
    }
  }

  return parsed;
}

export class TwitchIrcClient extends EventEmitter {
  constructor(options = {}) {
    super();
    this.WebSocketImpl = options.WebSocketImpl || globalThis.WebSocket;
    this.url = options.url || 'wss://irc-ws.chat.twitch.tv:443';

    this.channel = '';
    this.roomId = '';
    this.socket = null;
    this.status = 'idle';
    this.lastError = '';
    this.manualDisconnect = false;
    this.reconnectAttempts = 0;

    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.heartbeatTimeout = null;
  }

  getStatus() {
    return {
      status: this.status,
      channel: this.channel,
      roomId: this.roomId,
      lastError: this.lastError,
    };
  }

  configure(channel = '', { forceReconnect = false } = {}) {
    const nextChannel = normalizeChannel(channel);
    if (!nextChannel) {
      this.channel = '';
      this.roomId = '';
      this.disconnect();
      return;
    }

    const unchanged = nextChannel === this.channel;
    if (
      !forceReconnect &&
      unchanged &&
      this.socket &&
      (this.status === 'connected' || this.status === 'connecting')
    ) {
      return;
    }

    this.channel = nextChannel;
    if (!unchanged) {
      this.roomId = '';
    }
    this.manualDisconnect = false;
    this.reconnectAttempts = 0;
    this.lastError = '';

    this.#closeSocket();
    this.#clearTimers();
    this.#connect();
  }

  disconnect() {
    this.manualDisconnect = true;
    this.#clearTimers();
    this.#closeSocket();
    this.#setStatus('idle', '');
  }

  #setStatus(status, lastError = this.lastError) {
    this.status = status;
    this.lastError = lastError;
    this.emit('status', this.getStatus());
  }

  #connect() {
    if (!this.channel || this.manualDisconnect) return;
    if (typeof this.WebSocketImpl !== 'function') {
      this.#setStatus('error', 'WebSocket недоступен в текущей среде Node.js');
      return;
    }

    this.#setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting', '');

    let ws;
    try {
      ws = new this.WebSocketImpl(this.url);
    } catch (err) {
      this.lastError = err?.message || 'Не удалось подключиться к Twitch IRC';
      this.#scheduleReconnect();
      return;
    }

    this.socket = ws;

    ws.addEventListener('open', () => {
      if (this.socket !== ws) return;
      const rand = 10000 + Math.floor(Math.random() * 89999);
      this.#sendRaw('CAP REQ :twitch.tv/tags twitch.tv/commands');
      this.#sendRaw(`NICK justinfan${rand}`);
      this.#sendRaw(`JOIN #${this.channel}`);
    });

    ws.addEventListener('message', (event) => {
      if (this.socket !== ws) return;
      const data = typeof event?.data === 'string' ? event.data : String(event?.data ?? '');
      const lines = data.split('\r\n');
      for (const line of lines) {
        if (!line) continue;
        this.#handleLine(line);
      }
    });

    ws.addEventListener('error', () => {
      if (this.socket !== ws) return;
      if (!this.lastError) {
        this.lastError = 'Ошибка соединения с Twitch IRC';
      }
    });

    ws.addEventListener('close', () => {
      if (this.socket !== ws) return;
      this.socket = null;
      this.#clearHeartbeat();
      if (this.manualDisconnect) return;
      this.#scheduleReconnect();
    });
  }

  #handleLine(line) {
    const parsed = parseIrcLine(line);
    if (!parsed) return;

    if (parsed.command === 'PING') {
      const target = parsed.params[0] || 'tmi.twitch.tv';
      this.#sendRaw(`PONG :${target}`);
      return;
    }

    if (parsed.command === 'PONG') {
      if (this.heartbeatTimeout) {
        clearTimeout(this.heartbeatTimeout);
        this.heartbeatTimeout = null;
      }
      return;
    }

    if (parsed.command === '001' || parsed.command === 'JOIN') {
      this.reconnectAttempts = 0;
      this.#startHeartbeat();
      if (this.status !== 'connected') {
        this.#setStatus('connected', '');
      }
      return;
    }

    if (parsed.command === 'ROOMSTATE' && parsed.roomState) {
      if (parsed.roomState.roomId && parsed.roomState.roomId !== this.roomId) {
        this.roomId = parsed.roomState.roomId;
        this.emit('status', this.getStatus());
        this.emit('roomstate', {
          channel: parsed.roomState.channel || this.channel,
          roomId: parsed.roomState.roomId,
        });
      }
      return;
    }

    if (parsed.command === 'PRIVMSG' && parsed.chatMessage) {
      this.emit('message', parsed.chatMessage);
      return;
    }

    if (parsed.command === 'CLEARMSG' && parsed.deleteMessage?.messageId) {
      this.emit('delete_message', parsed.deleteMessage);
      return;
    }

    if (parsed.command === 'CLEARCHAT' && parsed.clearChat) {
      this.emit('clear_chat', parsed.clearChat);
      return;
    }

    if (parsed.command === 'USERNOTICE' && parsed.systemEvent) {
      this.emit('system_event', parsed.systemEvent);
    }
  }

  #sendRaw(line) {
    if (!this.socket || typeof this.socket.send !== 'function') return;
    try {
      this.socket.send(line);
    } catch {
      // Close handler will trigger reconnect if needed.
    }
  }

  #startHeartbeat() {
    this.#clearHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (!this.socket || this.status !== 'connected') return;
      this.#sendRaw('PING :tmi.twitch.tv');
      this.heartbeatTimeout = setTimeout(() => {
        if (this.socket) {
          this.#closeSocket();
          if (!this.manualDisconnect) {
            this.#scheduleReconnect();
          }
        }
      }, HEARTBEAT_TIMEOUT_MS);
      this.heartbeatTimeout.unref?.();
    }, HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref?.();
  }

  #clearHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = null;
    }
  }

  #scheduleReconnect() {
    if (this.manualDisconnect || !this.channel) return;
    if (this.reconnectTimer) return;

    const delayMs = Math.min(MAX_BACKOFF_MS, 2000 * 2 ** this.reconnectAttempts);
    this.reconnectAttempts += 1;
    this.#setStatus('reconnecting', this.lastError || `Переподключение через ${Math.round(delayMs / 1000)} сек...`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.#connect();
    }, delayMs);
    this.reconnectTimer.unref?.();
  }

  #clearTimers() {
    this.#clearHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  #closeSocket() {
    const ws = this.socket;
    this.socket = null;
    if (ws && typeof ws.close === 'function') {
      try {
        ws.close();
      } catch {
        // Ignore close errors.
      }
    }
  }
}
