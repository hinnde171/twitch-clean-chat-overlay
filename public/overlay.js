(() => {
  const IS_PREVIEW = new URLSearchParams(window.location.search).get('preview') === '1';

  const FALLBACK_COLORS = [
    '#ff6b6b', '#4ecdc4', '#ffe66d', '#a29bfe', '#fd79a8',
    '#55efc4', '#74b9ff', '#fab1a0', '#81ecec', '#f8a5c2',
    '#f7d794', '#78e08f', '#60a3bc', '#e55039', '#6c5ce7',
  ];

  const BADGE_DEFS = {
    broadcaster: {
      bg: '#e91916',
      tag: 'STR',
      svg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>',
    },
    moderator: {
      bg: '#00ad03',
      tag: 'MOD',
      svg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M19.5 3.5L12 11l-1.5-1.5-2 2 2 2-6 6 2 2 6-6 2 2 2-2-1.5-1.5 7.5-7.5V3.5z"/></svg>',
    },
    vip: {
      bg: '#e005b9',
      tag: 'VIP',
      svg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2L2 9l10 13L22 9 12 2z"/></svg>',
    },
    founder: {
      bg: '#9146ff',
      tag: 'FND',
      svg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2l2.9 6.2L22 9.2l-5 4.8 1.2 7L12 17.7 5.8 21 7 14 2 9.2l7.1-1L12 2z"/></svg>',
    },
    subscriber: {
      bg: '#8205b4',
      tag: 'SUB',
      svg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 3l2.6 5.5L21 9.3l-4.5 4.3 1.1 6.4L12 17l-5.6 3 1.1-6.4L3 9.3l6.4-.8L12 3z"/></svg>',
    },
    partner: {
      bg: '#9146ff',
      tag: 'PRT',
      svg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>',
    },
    bits: {
      bg: '#38bdf8',
      tag: 'BIT',
      svg: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 2L5 12l7 10 7-10L12 2z"/></svg>',
    },
  };

  const URL_RE = /^(https?:\/\/|www\.)\S+$/i;
  const EMOJI_RE = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu;
  const MENTION_RE = /(@[a-zA-Z0-9_]{2,25})/g;

  const stageEl = document.getElementById('overlayStage');
  const containerEl = document.getElementById('chatContainer');
  const listEl = document.getElementById('chatList');
  const customCssEl = document.getElementById('customCssStyle');

  let config = null;
  let fontsCatalog = [];
  let emotesCatalog = { global: { sevenTv: {}, bttv: {}, ffz: {} }, channel: { sevenTv: {}, bttv: {}, ffz: {} } };
  let messages = [];
  const expiryTimers = new Map();
  let lastLoadedFontKey = '';

  function hexToRgb(hex) {
    if (typeof hex !== 'string') return { r: 255, g: 255, b: 255 };
    const clean = hex.replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255,
    };
  }

  function hexToRgba(hex, opacityPct) {
    const { r, g, b } = hexToRgb(hex);
    const a = Math.min(1, Math.max(0, Number(opacityPct) / 100));
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h, s, l };
  }

  function hslToHex(h, s, l) {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    let r; let g; let b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    const toHex = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function liftColorBrightness(hex, minPct) {
    const { r, g, b } = hexToRgb(hex);
    const hsl = rgbToHsl(r, g, b);
    const minL = Math.min(0.92, Math.max(0, Number(minPct) / 100));
    if (hsl.l < minL) {
      return hslToHex(hsl.h, Math.min(0.92, Math.max(hsl.s, 0.35)), minL);
    }
    return hex;
  }

  function hashString(str) {
    let hash = 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      hash = (hash * 31 + s.charCodeAt(i)) | 0;
    }
    return Math.abs(hash);
  }

  function getUsernameColor(msg) {
    const badges = msg.badges || {};
    if (config.usernameColorMode === 'single') {
      return config.singleUsernameColor;
    }
    if (config.usernameColorMode === 'role') {
      if (badges.broadcaster) return config.roleColorBroadcaster;
      if (badges.moderator) return config.roleColorModerator;
      if (badges.vip) return config.roleColorVip;
      if (badges.subscriber || badges.founder) return config.roleColorSubscriber;
      return config.roleColorViewer;
    }
    const baseColor = msg.color && /^#[0-9a-fA-F]{3,6}$/.test(msg.color)
      ? msg.color
      : FALLBACK_COLORS[hashString(msg.login || msg.displayName) % FALLBACK_COLORS.length];

    if (config.usernameColorMode === 'twitch-readable') {
      return liftColorBrightness(baseColor, config.minUsernameBrightness);
    }
    return baseColor;
  }

  function getHighlightColor(msg) {
    const badges = msg.badges || {};
    if (msg.highlighted && config.highlightChannelPoints) return config.highlightChannelPointsColor;
    if (msg.firstMsg && config.highlightFirstMessage) return config.highlightFirstMessageColor;
    if (badges.broadcaster && config.highlightBroadcaster) return config.highlightBroadcasterColor;
    if (badges.moderator && config.highlightModerator) return config.highlightModeratorColor;
    if (badges.vip && config.highlightVip) return config.highlightVipColor;
    return '';
  }

  function ensureGoogleFont(cfg) {
    const customName = (cfg.customFontFamily || '').trim();
    const fontMeta = fontsCatalog.find((f) => f.id === cfg.fontFamily);
    const key = `${cfg.loadGoogleFont}|${cfg.fontFamily}|${customName}`;
    if (key === lastLoadedFontKey) return;
    lastLoadedFontKey = key;

    let linkEl = document.getElementById('googleFontLink');
    if (!cfg.loadGoogleFont || (!customName && fontMeta?.system)) {
      if (linkEl) linkEl.remove();
      return;
    }

    const familyName = customName ? customName.split(',')[0].replace(/['"]/g, '').trim() : (fontMeta?.id || cfg.fontFamily);
    if (!familyName) return;

    const weights = fontMeta?.weights || '400;500;600;700;800;900';
    const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(familyName)}:wght@${weights}&display=swap`;
    if (!linkEl) {
      linkEl = document.createElement('link');
      linkEl.id = 'googleFontLink';
      linkEl.rel = 'stylesheet';
      document.head.appendChild(linkEl);
    }
    if (linkEl.href !== href) {
      linkEl.href = href;
    }
  }

  function applyConfigStyles() {
    if (!config) return;
    const root = document.documentElement.style;

    ensureGoogleFont(config);

    const fontMeta = fontsCatalog.find((f) => f.id === config.fontFamily);
    const customFont = (config.customFontFamily || '').trim();
    const resolvedFont = customFont
      ? `'${customFont.replace(/'/g, '')}', 'Inter', 'Segoe UI', system-ui, sans-serif`
      : (fontMeta?.family || `'${config.fontFamily}', 'Segoe UI', system-ui, sans-serif`);

    root.setProperty('--overlay-width', config.overlayWidth > 0 ? `${config.overlayWidth}px` : '100%');
    root.setProperty('--overlay-height', config.overlayHeight > 0 ? `${config.overlayHeight}px` : '100%');
    root.setProperty('--overlay-scale', String(config.overlayScale));
    root.setProperty('--overlay-opacity', String(config.overlayOpacity / 100));
    root.setProperty('--pad-top', `${config.paddingTop}px`);
    root.setProperty('--pad-right', `${config.paddingRight}px`);
    root.setProperty('--pad-bottom', `${config.paddingBottom}px`);
    root.setProperty('--pad-left', `${config.paddingLeft}px`);

    if (config.overlayBgEnabled) {
      root.setProperty('--overlay-bg', hexToRgba(config.overlayBgColor, config.overlayBgOpacity));
      root.setProperty('--overlay-blur', `${config.overlayBgBlur}px`);
      root.setProperty('--overlay-radius', `${config.overlayBgRadius}px`);
    } else {
      root.setProperty('--overlay-bg', 'transparent');
      root.setProperty('--overlay-blur', '0px');
      root.setProperty('--overlay-radius', `${config.overlayBgRadius}px`);
    }

    root.setProperty('--overlay-border-width', `${config.overlayBorderWidth}px`);
    root.setProperty(
      '--overlay-border-color',
      config.overlayBorderWidth > 0 ? hexToRgba(config.overlayBorderColor, config.overlayBorderOpacity) : 'transparent',
    );
    root.setProperty('--edge-fade-size', `${config.edgeFadeSize}%`);

    root.setProperty('--font-family', resolvedFont);
    root.setProperty('--font-size', `${config.fontSize}px`);
    root.setProperty(
      '--username-font-size',
      config.usernameFontSize > 0 ? `${config.usernameFontSize}px` : `${config.fontSize}px`,
    );
    root.setProperty('--font-weight', String(config.fontWeight));
    root.setProperty('--username-font-weight', String(config.usernameFontWeight));
    root.setProperty('--line-height', String(config.lineHeight));
    root.setProperty('--letter-spacing', `${config.letterSpacing}px`);
    root.setProperty('--word-spacing', `${config.wordSpacing}px`);
    root.setProperty('--text-transform', config.textTransform);
    root.setProperty('--username-transform', config.usernameTransform);
    root.setProperty('--text-color', hexToRgba(config.textColor, config.textOpacity));
    root.setProperty('--word-break', config.wordBreak);

    if (config.textStrokeEnabled && config.textStrokeWidth > 0) {
      root.setProperty('--text-stroke', `${config.textStrokeWidth}px ${config.textStrokeColor}`);
    } else {
      root.setProperty('--text-stroke', '0px transparent');
    }

    if (config.textShadowEnabled) {
      root.setProperty(
        '--text-shadow',
        `${config.textShadowX}px ${config.textShadowY}px ${config.textShadowBlur}px ${hexToRgba(config.textShadowColor, config.textShadowOpacity)}`,
      );
    } else {
      root.setProperty('--text-shadow', 'none');
    }

    root.setProperty('--msg-gap', `${config.messageGap}px`);
    root.setProperty('--msg-max-width', config.messageMaxWidth > 0 ? `${config.messageMaxWidth}px` : '100%');

    if (config.messageBgEnabled) {
      root.setProperty('--msg-bg', hexToRgba(config.messageBgColor, config.messageBgOpacity));
      root.setProperty('--msg-blur', `${config.messageBgBlur}px`);
      root.setProperty('--msg-pad-x', `${config.messagePaddingX}px`);
      root.setProperty('--msg-pad-y', `${config.messagePaddingY}px`);
      root.setProperty('--msg-radius', `${config.messageBorderRadius}px`);
    } else {
      root.setProperty('--msg-bg', 'transparent');
      root.setProperty('--msg-blur', '0px');
      root.setProperty('--msg-pad-x', config.messageBorderWidth > 0 ? `${config.messagePaddingX}px` : '0px');
      root.setProperty('--msg-pad-y', config.messageBorderWidth > 0 ? `${config.messagePaddingY}px` : '0px');
      root.setProperty('--msg-radius', `${config.messageBorderRadius}px`);
    }

    root.setProperty('--msg-border-width', `${config.messageBorderWidth}px`);
    root.setProperty(
      '--msg-border-color',
      config.messageBorderWidth > 0 ? hexToRgba(config.messageBorderColor, config.messageBorderOpacity) : 'transparent',
    );
    root.setProperty('--msg-accent-width', `${config.messageAccentBarWidth}px`);
    root.setProperty('--alt-bg-color', hexToRgba('#ffffff', config.alternateBgOpacity));
    root.setProperty('--sep-gap', `${config.separatorGap}px`);
    root.setProperty('--sep-custom-color', config.separatorCustomColor);

    root.setProperty('--ts-color', config.timestampColor);
    root.setProperty('--ts-size', `${config.timestampSize}px`);
    root.setProperty('--badge-size', `${config.badgeSize}px`);
    root.setProperty('--badge-gap', `${config.badgeGap}px`);

    const resolvedEmoteSize = config.emoteScaleWithFont
      ? Math.round(config.fontSize * config.emoteFontRatio)
      : config.emoteSize;
    root.setProperty('--emote-size', `${resolvedEmoteSize}px`);
    root.setProperty('--emote-only-scale', String(config.emoteOnlyScale));
    root.setProperty('--emoji-scale', String(config.emojiScale));
    root.setProperty('--mention-color', config.mentionColor);

    root.setProperty('--enter-duration', `${config.enterDurationMs}ms`);
    root.setProperty('--exit-duration', `${config.autoHideFadeMs}ms`);

    stageEl.className = `overlay-stage h-${config.horizontalAlign} v-${config.verticalAlign}`;
    const fadeEdge = config.direction === 'newest-top' ? 'fade-bottom' : 'fade-top';
    containerEl.className = `chat-container dir-${config.direction} v-${config.verticalAlign}${config.edgeFadeEnabled && config.edgeFadeSize > 0 ? ` edge-fade ${fadeEdge}` : ''}`;
    listEl.className = `chat-list dir-${config.direction} align-${config.horizontalAlign}${config.messageFullWidth ? ' full-width' : ''}`;

    customCssEl.textContent = config.customCss || '';
  }

  function formatTimestamp(ts) {
    if (!config || config.showTimestamps === 'off') return '';
    const d = new Date(ts || Date.now());
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (config.showTimestamps === 'hhmmss') {
      const ss = String(d.getSeconds()).padStart(2, '0');
      return `${hh}:${mm}:${ss}`;
    }
    return `${hh}:${mm}`;
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function applyWordFilters(text) {
    if (!config || !Array.isArray(config.blockedWords) || config.blockedWords.length === 0) {
      return { hidden: false, text };
    }
    let out = text;
    for (const word of config.blockedWords) {
      if (!word) continue;
      const re = new RegExp(escapeRegExp(word), 'gi');
      if (re.test(out)) {
        if (config.blockedWordAction === 'hide') {
          return { hidden: true, text: '' };
        }
        out = out.replace(re, (m) => '*'.repeat(Math.min(8, m.length)));
      }
    }
    return { hidden: false, text: out };
  }

  function passesFilters(msg, prevMsg) {
    if (!config) return true;
    if (msg.isSystem) {
      return Boolean(config.showSystemEvents);
    }
    if (msg.isAction && !config.showActionMessages) {
      return false;
    }
    const login = (msg.login || '').toLowerCase();
    if (config.ignoredUsers.includes(login)) {
      return false;
    }
    const rawText = String(msg.text || '');
    if (config.hideCommands && config.commandPrefixes) {
      const prefixes = config.commandPrefixes.split('').filter(Boolean);
      const trimmed = rawText.trimStart();
      if (prefixes.some((p) => trimmed.startsWith(p))) {
        return false;
      }
    }
    if (config.deduplicateSpam && prevMsg && !prevMsg.isSystem) {
      if (prevMsg.login === msg.login && prevMsg.text === msg.text) {
        return false;
      }
    }
    if (config.blockedWords.length > 0 && config.blockedWordAction === 'hide') {
      const filtered = applyWordFilters(rawText);
      if (filtered.hidden) return false;
    }
    return true;
  }

  function lookupThirdPartyEmote(word) {
    if (!config || !emotesCatalog) return null;
    if (config.enable7TVEmotes) {
      const hit = emotesCatalog.channel?.sevenTv?.[word] || emotesCatalog.global?.sevenTv?.[word];
      if (hit) return hit;
    }
    if (config.enableBTTVEmotes) {
      const hit = emotesCatalog.channel?.bttv?.[word] || emotesCatalog.global?.bttv?.[word];
      if (hit) return hit;
    }
    if (config.enableFFZEmotes) {
      const hit = emotesCatalog.channel?.ffz?.[word] || emotesCatalog.global?.ffz?.[word];
      if (hit) return hit;
    }
    return null;
  }

  function createEmoteImg(url, alt, extraClass = '') {
    const img = document.createElement('img');
    img.src = url;
    img.alt = alt;
    img.title = alt;
    img.decoding = 'async';
    img.loading = 'lazy';
    img.className = extraClass ? `msg-emote ${extraClass}` : 'msg-emote';
    return img;
  }

  function appendPlainSegment(parent, segmentText) {
    if (!segmentText) return;
    const channelName = (config.channel || '').toLowerCase();

    // Split by whitespace while keeping whitespace tokens
    const parts = segmentText.split(/(\s+)/);
    let lastNonSpaceNode = null;
    let onlyEmotes = true;

    for (const part of parts) {
      if (!part) continue;
      if (/^\s+$/.test(part)) {
        parent.appendChild(document.createTextNode(part));
        continue;
      }

      // Check URL
      if (URL_RE.test(part)) {
        if (config.hideLinks === 'hide') {
          continue;
        }
        if (config.hideLinks === 'replace') {
          const span = document.createElement('span');
          span.className = 'msg-link-replaced';
          span.textContent = '[ссылка]';
          parent.appendChild(span);
          onlyEmotes = false;
          lastNonSpaceNode = span;
          continue;
        }
      }

      // Check 3rd party emote
      const emote = lookupThirdPartyEmote(part);
      if (emote) {
        if (
          emote.zeroWidth &&
          config.enableZeroWidthEmotes &&
          lastNonSpaceNode &&
          lastNonSpaceNode.classList &&
          (lastNonSpaceNode.classList.contains('msg-emote') || lastNonSpaceNode.classList.contains('emote-zw-stack'))
        ) {
          let stack = lastNonSpaceNode;
          if (!stack.classList.contains('emote-zw-stack')) {
            stack = document.createElement('span');
            stack.className = 'emote-zw-stack';
            lastNonSpaceNode.replaceWith(stack);
            stack.appendChild(lastNonSpaceNode);
          }
          stack.appendChild(createEmoteImg(emote.url, part, 'emote-zw-overlay'));
          lastNonSpaceNode = stack;
          continue;
        }
        const img = createEmoteImg(emote.url, part);
        parent.appendChild(img);
        lastNonSpaceNode = img;
        continue;
      }

      onlyEmotes = false;

      // Split mentions & unicode emoji inside regular word
      const mentionPieces = part.split(MENTION_RE);
      for (const mp of mentionPieces) {
        if (!mp) continue;
        if (mp.startsWith('@') && mp.length > 2) {
          const target = mp.slice(1).toLowerCase();
          const isChan = config.highlightChannelMention && channelName && target === channelName;
          if (config.highlightMentions || isChan) {
            const mSpan = document.createElement('span');
            mSpan.className = isChan ? 'msg-mention is-channel' : 'msg-mention';
            mSpan.textContent = mp;
            parent.appendChild(mSpan);
            lastNonSpaceNode = mSpan;
            continue;
          }
        }

        // Emoji handling
        const emojiPieces = mp.split(EMOJI_RE);
        for (const ep of emojiPieces) {
          if (!ep) continue;
          EMOJI_RE.lastIndex = 0;
          if (EMOJI_RE.test(ep)) {
            if (config.showUnicodeEmoji) {
              const eSpan = document.createElement('span');
              eSpan.className = 'msg-emoji';
              eSpan.textContent = ep;
              parent.appendChild(eSpan);
              lastNonSpaceNode = eSpan;
            }
          } else {
            const tn = document.createTextNode(ep);
            parent.appendChild(tn);
            lastNonSpaceNode = tn;
          }
        }
      }
    }

    return onlyEmotes;
  }

  function buildMessageBody(msg) {
    const span = document.createElement('span');
    span.className = 'msg-text';

    let rawText = String(msg.text || '');
    const filtered = applyWordFilters(rawText);
    rawText = filtered.text;

    const maxLen = config.maxMessageLength;
    const isTruncated = maxLen > 0 && Array.from(rawText).length > maxLen;
    if (isTruncated) {
      rawText = `${Array.from(rawText).slice(0, maxLen).join('')}…`;
    }

    // Use Unicode code points so Twitch emote positions match even after emojis
    const codePoints = Array.from(rawText);
    const twitchEmotes = config.enableTwitchEmotes && Array.isArray(msg.twitchEmotes) && !isTruncated
      ? [...msg.twitchEmotes].sort((a, b) => a.start - b.start)
      : [];

    if (twitchEmotes.length === 0) {
      const onlyEmotes = appendPlainSegment(span, rawText);
      const hasEmote = span.querySelector('.msg-emote') !== null;
      return { node: span, emoteOnly: Boolean(onlyEmotes && hasEmote) };
    }

    let cursor = 0;
    let onlyEmotes = true;
    let hasEmote = false;

    for (const em of twitchEmotes) {
      if (em.start < cursor || em.end >= codePoints.length) continue;
      if (em.start > cursor) {
        const before = codePoints.slice(cursor, em.start).join('');
        const subOnlyEmotes = appendPlainSegment(span, before);
        if (!subOnlyEmotes && before.trim().length > 0) {
          onlyEmotes = false;
        }
      }
      const alt = codePoints.slice(em.start, em.end + 1).join('');
      const url = `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(em.id)}/default/dark/2.0`;
      span.appendChild(createEmoteImg(url, alt));
      hasEmote = true;
      cursor = em.end + 1;
    }

    if (cursor < codePoints.length) {
      const after = codePoints.slice(cursor).join('');
      const subOnlyEmotes = appendPlainSegment(span, after);
      if (!subOnlyEmotes && after.trim().length > 0) {
        onlyEmotes = false;
      }
    }

    return { node: span, emoteOnly: Boolean(onlyEmotes && hasEmote) };
  }

  function createBadgesElement(badges) {
    if (!config.showBadges || !badges) return null;
    const list = [];
    if (badges.broadcaster && config.badgeBroadcaster) list.push('broadcaster');
    if (badges.moderator && config.badgeModerator) list.push('moderator');
    if (badges.vip && config.badgeVip) list.push('vip');
    if (badges.founder && config.badgeFounder) list.push('founder');
    else if (badges.subscriber && config.badgeSubscriber) list.push('subscriber');
    if (badges.partner && config.badgePartner) list.push('partner');
    if (badges.bits && config.badgeBits) list.push('bits');

    if (list.length === 0) return null;

    const wrap = document.createElement('span');
    wrap.className = 'msg-badges';

    for (const key of list) {
      const def = BADGE_DEFS[key];
      if (!def) continue;
      if (config.badgeStyle === 'text-tags') {
        const tag = document.createElement('span');
        tag.className = 'badge-tag';
        tag.style.background = def.bg;
        tag.textContent = def.tag;
        wrap.appendChild(tag);
      } else {
        const icon = document.createElement('span');
        icon.className = 'badge-svg';
        icon.style.background = def.bg;
        icon.innerHTML = def.svg; // Static trusted icon definitions only
        wrap.appendChild(icon);
      }
    }
    return wrap;
  }

  function buildMessageNode(group, idx, animate) {
    const first = group[0];
    const el = document.createElement('div');
    el.dataset.msgIds = group.map((m) => m.id).join(',');

    if (first.isSystem) {
      el.className = 'chat-msg is-system';
      if (animate && config.enterAnimation !== 'none' && config.enterDurationMs > 0) {
        el.classList.add(`anim-${config.enterAnimation}`);
      }
      el.textContent = first.text || '';
      return el;
    }

    const userColor = getUsernameColor(first);
    const highlightColor = getHighlightColor(first);

    const classes = ['chat-msg', `layout-${config.layoutMode}`];
    if (config.messageBgEnabled) classes.push('has-bg');
    if (config.alternateBgEnabled && idx % 2 === 1) classes.push('alt-row');
    if (config.messageAccentBarEnabled) classes.push('has-accent-bar');
    if (highlightColor) classes.push('is-highlighted');
    if (first.isAction) classes.push('is-action');
    if (animate && config.enterAnimation !== 'none' && config.enterDurationMs > 0) {
      classes.push(`anim-${config.enterAnimation}`);
    }

    el.style.setProperty('--user-color', userColor);
    el.style.setProperty('--accent-color', highlightColor || userColor);
    if (highlightColor) {
      el.style.setProperty('--highlight-color', highlightColor);
    }

    // Optional reply context
    if (config.showReplyContext && first.reply && first.reply.parentDisplayName) {
      const replyEl = document.createElement('div');
      replyEl.className = 'reply-context';
      const arrow = document.createElement('span');
      arrow.className = 'reply-arrow';
      arrow.textContent = '↩';
      const replyText = document.createElement('span');
      replyText.textContent = `@${first.reply.parentDisplayName}: ${first.reply.parentMsgBody || ''}`;
      replyEl.append(arrow, replyText);
      el.appendChild(replyEl);
    }

    const main = document.createElement('div');
    main.className = 'msg-main';

    const header = document.createElement('span');
    header.className = 'msg-header';

    const ts = formatTimestamp(first.timestamp);
    if (ts) {
      const tsEl = document.createElement('span');
      tsEl.className = 'msg-timestamp';
      tsEl.textContent = ts;
      header.appendChild(tsEl);
    }

    const badgesEl = createBadgesElement(first.badges);
    if (badgesEl) {
      header.appendChild(badgesEl);
    }

    if (config.showUsernames) {
      const nameEl = document.createElement('span');
      nameEl.className = 'msg-username';
      nameEl.textContent = first.displayName || first.login || 'viewer';
      header.appendChild(nameEl);

      if (!first.isAction && config.separator) {
        const sepEl = document.createElement('span');
        sepEl.className = 'msg-separator';
        if (config.separatorColorMode === 'same-as-nick') sepEl.classList.add('sep-nick');
        else if (config.separatorColorMode === 'custom') sepEl.classList.add('sep-custom');
        sepEl.textContent = config.separator;
        header.appendChild(sepEl);
      } else if (first.isAction) {
        header.appendChild(document.createTextNode(' '));
      }
    }

    main.appendChild(header);

    let allEmoteOnly = true;
    if (group.length === 1) {
      const { node, emoteOnly } = buildMessageBody(first);
      main.appendChild(node);
      allEmoteOnly = emoteOnly;
    } else {
      const merged = document.createElement('div');
      merged.className = 'merged-lines';
      for (const m of group) {
        const line = document.createElement('div');
        line.className = 'merged-continuation';
        const { node, emoteOnly } = buildMessageBody(m);
        if (!emoteOnly) allEmoteOnly = false;
        line.appendChild(node);
        merged.appendChild(line);
      }
      main.appendChild(merged);
    }

    if (allEmoteOnly) {
      classes.push('msg-emote-only');
    }

    el.className = classes.join(' ');
    el.appendChild(main);
    return el;
  }

  function clearExpiryTimers() {
    for (const timer of expiryTimers.values()) {
      clearTimeout(timer);
    }
    expiryTimers.clear();
  }

  function scheduleExpiry(msgEl, lastTimestamp) {
    if (!config || config.autoHideSeconds <= 0) return;
    const hideAt = lastTimestamp + config.autoHideSeconds * 1000;
    const remaining = hideAt - Date.now();
    const idKey = msgEl.dataset.msgIds || '';
    if (remaining <= 0) {
      msgEl.remove();
      return;
    }
    const timer = setTimeout(() => {
      expiryTimers.delete(idKey);
      if (!msgEl.isConnected) return;
      msgEl.classList.add('is-exiting', `exit-${config.exitAnimation}`);
      setTimeout(() => {
        msgEl.remove();
      }, config.autoHideFadeMs + 40);
    }, remaining);
    expiryTimers.set(idKey, timer);
  }

  function buildGroups(visibleMessages) {
    const groups = [];
    for (const msg of visibleMessages) {
      const prevGroup = groups[groups.length - 1];
      const prevMsg = prevGroup ? prevGroup[prevGroup.length - 1] : null;
      const canMerge =
        config.mergeConsecutive &&
        prevMsg &&
        !msg.isSystem &&
        !prevMsg.isSystem &&
        !msg.isAction &&
        !prevMsg.isAction &&
        !msg.reply &&
        !msg.highlighted &&
        prevMsg.login &&
        prevMsg.login === msg.login;
      if (canMerge) {
        prevGroup.push(msg);
      } else {
        groups.push([msg]);
      }
    }
    return groups;
  }

  function renderAll({ animateLast = false } = {}) {
    if (!config) return;
    clearExpiryTimers();
    listEl.innerHTML = '';

    const visible = [];
    for (const msg of messages) {
      const prev = visible[visible.length - 1] || null;
      if (passesFilters(msg, prev)) {
        if (config.autoHideSeconds > 0 && Date.now() - msg.timestamp > config.autoHideSeconds * 1000) {
          continue;
        }
        visible.push(msg);
      }
    }

    const groups = buildGroups(visible);
    const trimmed = groups.slice(-config.maxMessages);

    if (trimmed.length === 0 && IS_PREVIEW) {
      const empty = document.createElement('div');
      empty.className = 'preview-empty';
      empty.textContent = 'Нажмите «Тестовый пакет» или «Авто-демо», чтобы увидеть чат';
      listEl.appendChild(empty);
      return;
    }

    trimmed.forEach((group, idx) => {
      const isLast = animateLast && idx === trimmed.length - 1;
      const node = buildMessageNode(group, idx, isLast);
      listEl.appendChild(node);
      scheduleExpiry(node, group[group.length - 1].timestamp);
    });
  }

  function connectSse() {
    const es = new EventSource('/api/events');

    es.addEventListener('init', (event) => {
      try {
        const data = JSON.parse(event.data);
        config = data.config;
        fontsCatalog = Array.isArray(data.fonts) ? data.fonts : [];
        if (data.emotes) emotesCatalog = data.emotes;
        messages = Array.isArray(data.messages) ? data.messages : [];
        applyConfigStyles();
        renderAll({ animateLast: false });
      } catch {
        // Ignore malformed payloads
      }
    });

    es.addEventListener('config', (event) => {
      try {
        config = JSON.parse(event.data);
        applyConfigStyles();
        renderAll({ animateLast: false });
      } catch {
        // Ignore malformed payloads
      }
    });

    es.addEventListener('emotes', (event) => {
      try {
        emotesCatalog = JSON.parse(event.data);
        renderAll({ animateLast: false });
      } catch {
        // Ignore malformed payloads
      }
    });

    es.addEventListener('message', (event) => {
      try {
        const msg = JSON.parse(event.data);
        messages.push(msg);
        if (messages.length > 120) {
          messages.splice(0, messages.length - 120);
        }
        renderAll({ animateLast: true });
      } catch {
        // Ignore malformed payloads
      }
    });

    es.addEventListener('delete_message', (event) => {
      try {
        const { messageId } = JSON.parse(event.data);
        messages = messages.filter((m) => m.id !== messageId);
        renderAll({ animateLast: false });
      } catch {
        // Ignore
      }
    });

    es.addEventListener('clear_user', (event) => {
      try {
        const { userId, login } = JSON.parse(event.data);
        messages = messages.filter((m) => {
          if (userId && m.userId && m.userId === userId) return false;
          if (login && m.login && m.login.toLowerCase() === login.toLowerCase()) return false;
          return true;
        });
        renderAll({ animateLast: false });
      } catch {
        // Ignore
      }
    });

    es.addEventListener('clear_all', () => {
      messages = [];
      renderAll({ animateLast: false });
    });

    es.onerror = () => {
      // EventSource reconnects automatically
    };
  }

  connectSse();
})();
