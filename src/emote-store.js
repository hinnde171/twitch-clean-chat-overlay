import { EventEmitter } from 'node:events';

const FETCH_TIMEOUT_MS = 5000;

async function fetchJson(fetchImpl, url) {
  const signal = typeof AbortSignal?.timeout === 'function'
    ? AbortSignal.timeout(FETCH_TIMEOUT_MS)
    : undefined;
  const res = await fetchImpl(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

function parse7TvEmotes(emotes) {
  const map = {};
  if (!Array.isArray(emotes)) return map;
  for (const emote of emotes) {
    const name = emote?.name;
    const id = emote?.id || emote?.data?.id;
    const host = emote?.data?.host;
    if (!name) continue;
    let url = '';
    if (host?.url) {
      const base = host.url.startsWith('//') ? `https:${host.url}` : host.url;
      url = `${base}/2x.webp`;
    } else if (id) {
      url = `https://cdn.7tv.app/emote/${id}/2x.webp`;
    }
    if (!url) continue;
    const flags = Number(emote?.flags ?? emote?.data?.flags ?? 0);
    const zeroWidth = (flags & 256) !== 0 || (Number(emote?.data?.flags ?? 0) & 256) !== 0;
    map[name] = { url, zeroWidth };
  }
  return map;
}

function parseBttvEmotes(emotes) {
  const map = {};
  if (!Array.isArray(emotes)) return map;
  for (const emote of emotes) {
    if (!emote?.code || !emote?.id) continue;
    map[emote.code] = {
      url: `https://cdn.betterttv.net/emote/${emote.id}/2x`,
      zeroWidth: false,
    };
  }
  return map;
}

function parseFfzSets(sets) {
  const map = {};
  if (!sets || typeof sets !== 'object') return map;
  for (const setObj of Object.values(sets)) {
    const emoticons = setObj?.emoticons;
    if (!Array.isArray(emoticons)) continue;
    for (const emote of emoticons) {
      if (!emote?.name || !emote?.urls) continue;
      let url = emote.urls['2'] || emote.urls['4'] || emote.urls['1'] || '';
      if (!url) continue;
      if (url.startsWith('//')) url = `https:${url}`;
      map[emote.name] = { url, zeroWidth: false };
    }
  }
  return map;
}

export class EmoteStore extends EventEmitter {
  constructor({ fetchImpl = globalThis.fetch } = {}) {
    super();
    this.fetchImpl = fetchImpl;
    this.global = { sevenTv: {}, bttv: {}, ffz: {} };
    this.channel = { sevenTv: {}, bttv: {}, ffz: {} };
    this.roomId = '';
    this.loadingGlobal = false;
  }

  getCatalog() {
    return {
      roomId: this.roomId,
      global: this.global,
      channel: this.channel,
      stats: {
        sevenTv: Object.keys(this.global.sevenTv).length + Object.keys(this.channel.sevenTv).length,
        bttv: Object.keys(this.global.bttv).length + Object.keys(this.channel.bttv).length,
        ffz: Object.keys(this.global.ffz).length + Object.keys(this.channel.ffz).length,
      },
    };
  }

  async loadGlobal() {
    if (this.loadingGlobal || typeof this.fetchImpl !== 'function') return;
    this.loadingGlobal = true;
    try {
      const [r7tv, rBttv, rFfz] = await Promise.allSettled([
        fetchJson(this.fetchImpl, 'https://7tv.io/v3/emote-sets/global'),
        fetchJson(this.fetchImpl, 'https://api.betterttv.net/3/cached/emotes/global'),
        fetchJson(this.fetchImpl, 'https://api.frankerfacez.com/v1/set/global'),
      ]);

      let changed = false;
      if (r7tv.status === 'fulfilled') {
        this.global.sevenTv = parse7TvEmotes(r7tv.value?.emotes);
        changed = true;
      }
      if (rBttv.status === 'fulfilled') {
        this.global.bttv = parseBttvEmotes(rBttv.value);
        changed = true;
      }
      if (rFfz.status === 'fulfilled') {
        this.global.ffz = parseFfzSets(rFfz.value?.sets);
        changed = true;
      }
      if (changed) {
        this.emit('updated', this.getCatalog());
      }
    } finally {
      this.loadingGlobal = false;
    }
  }

  async loadChannel(roomId, { force = false } = {}) {
    const cleanId = String(roomId || '').trim();
    if (!cleanId || typeof this.fetchImpl !== 'function') {
      this.roomId = '';
      this.channel = { sevenTv: {}, bttv: {}, ffz: {} };
      this.emit('updated', this.getCatalog());
      return;
    }
    if (!force && cleanId === this.roomId) return;

    this.roomId = cleanId;
    this.channel = { sevenTv: {}, bttv: {}, ffz: {} };

    const [r7tv, rBttv, rFfz] = await Promise.allSettled([
      fetchJson(this.fetchImpl, `https://7tv.io/v3/users/twitch/${encodeURIComponent(cleanId)}`),
      fetchJson(this.fetchImpl, `https://api.betterttv.net/3/cached/users/twitch/${encodeURIComponent(cleanId)}`),
      fetchJson(this.fetchImpl, `https://api.frankerfacez.com/v1/room/id/${encodeURIComponent(cleanId)}`),
    ]);

    if (this.roomId !== cleanId) return;

    if (r7tv.status === 'fulfilled') {
      this.channel.sevenTv = parse7TvEmotes(r7tv.value?.emote_set?.emotes);
    }
    if (rBttv.status === 'fulfilled') {
      const merged = [
        ...(Array.isArray(rBttv.value?.channelEmotes) ? rBttv.value.channelEmotes : []),
        ...(Array.isArray(rBttv.value?.sharedEmotes) ? rBttv.value.sharedEmotes : []),
      ];
      this.channel.bttv = parseBttvEmotes(merged);
    }
    if (rFfz.status === 'fulfilled') {
      this.channel.ffz = parseFfzSets(rFfz.value?.sets);
    }

    this.emit('updated', this.getCatalog());
  }
}
