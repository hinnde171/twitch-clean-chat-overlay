import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_CONFIG = Object.freeze({
  // Connection & Server
  port: 3738,
  channel: '',

  // Overlay Geometry & Container
  overlayWidth: 0,
  overlayHeight: 0,
  overlayScale: 1,
  overlayOpacity: 100,
  paddingTop: 12,
  paddingRight: 12,
  paddingBottom: 12,
  paddingLeft: 12,
  horizontalAlign: 'left',
  verticalAlign: 'bottom',
  direction: 'newest-bottom',
  overlayBgEnabled: false,
  overlayBgColor: '#000000',
  overlayBgOpacity: 60,
  overlayBgBlur: 0,
  overlayBgRadius: 12,
  overlayBorderWidth: 0,
  overlayBorderColor: '#ffffff',
  overlayBorderOpacity: 20,
  edgeFadeEnabled: true,
  edgeFadeSize: 14,

  // Typography & Letters
  fontFamily: 'Inter',
  customFontFamily: '',
  loadGoogleFont: true,
  fontSize: 22,
  usernameFontSize: 0,
  fontWeight: 700,
  usernameFontWeight: 800,
  lineHeight: 1.28,
  letterSpacing: 0,
  wordSpacing: 0,
  textTransform: 'none',
  usernameTransform: 'none',
  textColor: '#ffffff',
  textOpacity: 100,
  textStrokeEnabled: false,
  textStrokeWidth: 1.5,
  textStrokeColor: '#000000',
  textShadowEnabled: true,
  textShadowX: 0,
  textShadowY: 2,
  textShadowBlur: 4,
  textShadowColor: '#000000',
  textShadowOpacity: 85,
  wordBreak: 'break-word',

  // Message Layout & Boxes
  layoutMode: 'inline',
  messageGap: 6,
  messageMaxWidth: 0,
  messageFullWidth: false,
  messageBgEnabled: false,
  messageBgColor: '#0e0e10',
  messageBgOpacity: 65,
  messageBgBlur: 6,
  messagePaddingX: 10,
  messagePaddingY: 6,
  messageBorderRadius: 8,
  messageBorderWidth: 0,
  messageBorderColor: '#ffffff',
  messageBorderOpacity: 15,
  messageAccentBarEnabled: false,
  messageAccentBarWidth: 3,
  alternateBgEnabled: false,
  alternateBgOpacity: 8,
  separator: ': ',
  separatorColorMode: 'same-as-text',
  separatorCustomColor: '#a1a1aa',
  separatorGap: 2,
  maxMessages: 25,
  autoHideSeconds: 0,
  autoHideFadeMs: 400,
  maxMessageLength: 0,
  mergeConsecutive: false,
  showTimestamps: 'off',
  timestampColor: '#a1a1aa',
  timestampSize: 14,

  // Usernames, Colors & Badges
  showUsernames: true,
  usernameColorMode: 'twitch-readable',
  minUsernameBrightness: 58,
  singleUsernameColor: '#9146ff',
  roleColorBroadcaster: '#ff4d6d',
  roleColorModerator: '#00e58f',
  roleColorVip: '#e879f9',
  roleColorSubscriber: '#a78bfa',
  roleColorViewer: '#38bdf8',
  showBadges: false,
  badgeStyle: 'minimal-svg',
  badgeSize: 18,
  badgeGap: 4,
  badgeBroadcaster: true,
  badgeModerator: true,
  badgeVip: true,
  badgeSubscriber: true,
  badgeFounder: true,
  badgePartner: true,
  badgeBits: false,

  // Emotes & Emoji
  enableTwitchEmotes: true,
  enable7TVEmotes: true,
  enableBTTVEmotes: true,
  enableFFZEmotes: true,
  enableZeroWidthEmotes: true,
  emoteSize: 28,
  emoteScaleWithFont: true,
  emoteFontRatio: 1.25,
  emoteOnlyScale: 1.5,
  showUnicodeEmoji: true,
  emojiScale: 1.0,

  // Special Messages & Highlights
  highlightBroadcaster: false,
  highlightBroadcasterColor: '#ff4d6d',
  highlightModerator: false,
  highlightModeratorColor: '#00e58f',
  highlightVip: false,
  highlightVipColor: '#e879f9',
  highlightFirstMessage: false,
  highlightFirstMessageColor: '#f59e0b',
  highlightChannelPoints: true,
  highlightChannelPointsColor: '#9146ff',
  highlightMentions: false,
  mentionColor: '#ffd166',
  highlightChannelMention: false,
  showReplyContext: false,
  showActionMessages: true,
  showSystemEvents: false,

  // Animations
  enterAnimation: 'slide-up',
  enterDurationMs: 200,
  exitAnimation: 'fade',

  // Filters & Moderation
  hideCommands: false,
  commandPrefixes: '!',
  ignoredUsers: [],
  blockedWords: [],
  blockedWordAction: 'mask',
  hideLinks: 'off',
  respectModeration: true,
  deduplicateSpam: false,

  // Advanced
  customCss: '',
});

export const SECTION_KEYS = Object.freeze({
  overlay: [
    'overlayWidth', 'overlayHeight', 'overlayScale', 'overlayOpacity',
    'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'horizontalAlign', 'verticalAlign', 'direction',
    'overlayBgEnabled', 'overlayBgColor', 'overlayBgOpacity', 'overlayBgBlur', 'overlayBgRadius',
    'overlayBorderWidth', 'overlayBorderColor', 'overlayBorderOpacity',
    'edgeFadeEnabled', 'edgeFadeSize',
  ],
  typography: [
    'fontFamily', 'customFontFamily', 'loadGoogleFont',
    'fontSize', 'usernameFontSize', 'fontWeight', 'usernameFontWeight',
    'lineHeight', 'letterSpacing', 'wordSpacing',
    'textTransform', 'usernameTransform', 'textColor', 'textOpacity',
    'textStrokeEnabled', 'textStrokeWidth', 'textStrokeColor',
    'textShadowEnabled', 'textShadowX', 'textShadowY', 'textShadowBlur',
    'textShadowColor', 'textShadowOpacity', 'wordBreak',
  ],
  messages: [
    'layoutMode', 'messageGap', 'messageMaxWidth', 'messageFullWidth',
    'messageBgEnabled', 'messageBgColor', 'messageBgOpacity', 'messageBgBlur',
    'messagePaddingX', 'messagePaddingY', 'messageBorderRadius',
    'messageBorderWidth', 'messageBorderColor', 'messageBorderOpacity',
    'messageAccentBarEnabled', 'messageAccentBarWidth',
    'alternateBgEnabled', 'alternateBgOpacity',
    'separator', 'separatorColorMode', 'separatorCustomColor', 'separatorGap',
    'maxMessages', 'maxMessageLength', 'mergeConsecutive',
    'showTimestamps', 'timestampColor', 'timestampSize',
  ],
  users: [
    'showUsernames', 'usernameColorMode', 'minUsernameBrightness', 'singleUsernameColor',
    'roleColorBroadcaster', 'roleColorModerator', 'roleColorVip',
    'roleColorSubscriber', 'roleColorViewer',
    'showBadges', 'badgeStyle', 'badgeSize', 'badgeGap',
    'badgeBroadcaster', 'badgeModerator', 'badgeVip',
    'badgeSubscriber', 'badgeFounder', 'badgePartner', 'badgeBits',
  ],
  emotes: [
    'enableTwitchEmotes', 'enable7TVEmotes', 'enableBTTVEmotes', 'enableFFZEmotes',
    'enableZeroWidthEmotes', 'emoteSize', 'emoteScaleWithFont',
    'emoteFontRatio', 'emoteOnlyScale', 'showUnicodeEmoji', 'emojiScale',
  ],
  highlights: [
    'highlightBroadcaster', 'highlightBroadcasterColor',
    'highlightModerator', 'highlightModeratorColor',
    'highlightVip', 'highlightVipColor',
    'highlightFirstMessage', 'highlightFirstMessageColor',
    'highlightChannelPoints', 'highlightChannelPointsColor',
    'highlightMentions', 'mentionColor', 'highlightChannelMention',
    'showReplyContext', 'showActionMessages', 'showSystemEvents',
  ],
  animations: [
    'enterAnimation', 'enterDurationMs', 'exitAnimation',
    'autoHideSeconds', 'autoHideFadeMs',
  ],
  filters: [
    'hideCommands', 'commandPrefixes', 'ignoredUsers', 'blockedWords',
    'blockedWordAction', 'hideLinks', 'respectModeration', 'deduplicateSpam',
  ],
  advanced: ['customCss'],
});

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const MAX_CUSTOM_CSS_LEN = 16 * 1024;

export function normalizeChannel(raw) {
  if (typeof raw !== 'string') return '';
  let value = raw.trim();
  if (!value) return '';
  value = value.replace(/^https?:\/\/(www\.)?twitch\.tv\//i, '');
  value = value.replace(/^[#@]+/, '').trim();
  value = value.split(/[/?#]/)[0] || '';
  value = value.replace(/^[#@]+/, '').trim().toLowerCase();
  value = value.replace(/[^a-z0-9_]/g, '');
  return value.slice(0, 32);
}

function clampNumber(val, min, max, fallback, { integer = false, allowZero = false } = {}) {
  if (val === '' || val === null || val === undefined) return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  if (allowZero && num === 0) return 0;
  let clamped = Math.min(max, Math.max(min, num));
  if (integer) clamped = Math.round(clamped);
  else clamped = Math.round(clamped * 100) / 100;
  return clamped;
}

function pickEnum(val, allowed, fallback) {
  return allowed.includes(val) ? val : fallback;
}

function sanitizeColor(val, fallback) {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

function sanitizeBool(val, fallback) {
  if (typeof val === 'boolean') return val;
  if (val === 'true' || val === 1 || val === '1') return true;
  if (val === 'false' || val === 0 || val === '0') return false;
  return fallback;
}

function sanitizeStringList(val, fallback, { lowercase = false, maxItems = 200, maxItemLen = 64 } = {}) {
  let list = null;
  if (Array.isArray(val)) {
    list = val;
  } else if (typeof val === 'string') {
    list = val.split(/[\n,;]+/);
  } else {
    return Array.isArray(fallback) ? [...fallback] : [];
  }
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    let s = item.trim();
    if (!s) continue;
    if (lowercase) s = s.toLowerCase();
    s = s.slice(0, maxItemLen);
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeText(val, fallback, maxLen = 128) {
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

export function sanitizeConfig(input, base = DEFAULT_CONFIG) {
  const src = input && typeof input === 'object' ? input : {};
  const b = { ...DEFAULT_CONFIG, ...(base || {}) };

  const has = (k) => Object.hasOwn(src, k);

  return {
    port: has('port') ? clampNumber(src.port, 1024, 65535, b.port, { integer: true }) : b.port,
    channel: has('channel') ? normalizeChannel(src.channel) : b.channel,

    // Overlay Geometry
    overlayWidth: has('overlayWidth')
      ? clampNumber(src.overlayWidth, 150, 1920, b.overlayWidth, { integer: true, allowZero: true })
      : b.overlayWidth,
    overlayHeight: has('overlayHeight')
      ? clampNumber(src.overlayHeight, 100, 1440, b.overlayHeight, { integer: true, allowZero: true })
      : b.overlayHeight,
    overlayScale: has('overlayScale') ? clampNumber(src.overlayScale, 0.5, 2.5, b.overlayScale) : b.overlayScale,
    overlayOpacity: has('overlayOpacity') ? clampNumber(src.overlayOpacity, 0, 100, b.overlayOpacity, { integer: true }) : b.overlayOpacity,
    paddingTop: has('paddingTop') ? clampNumber(src.paddingTop, 0, 120, b.paddingTop, { integer: true }) : b.paddingTop,
    paddingRight: has('paddingRight') ? clampNumber(src.paddingRight, 0, 120, b.paddingRight, { integer: true }) : b.paddingRight,
    paddingBottom: has('paddingBottom') ? clampNumber(src.paddingBottom, 0, 120, b.paddingBottom, { integer: true }) : b.paddingBottom,
    paddingLeft: has('paddingLeft') ? clampNumber(src.paddingLeft, 0, 120, b.paddingLeft, { integer: true }) : b.paddingLeft,
    horizontalAlign: has('horizontalAlign') ? pickEnum(src.horizontalAlign, ['left', 'center', 'right'], b.horizontalAlign) : b.horizontalAlign,
    verticalAlign: has('verticalAlign') ? pickEnum(src.verticalAlign, ['bottom', 'top'], b.verticalAlign) : b.verticalAlign,
    direction: has('direction') ? pickEnum(src.direction, ['newest-bottom', 'newest-top'], b.direction) : b.direction,
    overlayBgEnabled: has('overlayBgEnabled') ? sanitizeBool(src.overlayBgEnabled, b.overlayBgEnabled) : b.overlayBgEnabled,
    overlayBgColor: has('overlayBgColor') ? sanitizeColor(src.overlayBgColor, b.overlayBgColor) : b.overlayBgColor,
    overlayBgOpacity: has('overlayBgOpacity') ? clampNumber(src.overlayBgOpacity, 0, 100, b.overlayBgOpacity, { integer: true }) : b.overlayBgOpacity,
    overlayBgBlur: has('overlayBgBlur') ? clampNumber(src.overlayBgBlur, 0, 30, b.overlayBgBlur, { integer: true }) : b.overlayBgBlur,
    overlayBgRadius: has('overlayBgRadius') ? clampNumber(src.overlayBgRadius, 0, 48, b.overlayBgRadius, { integer: true }) : b.overlayBgRadius,
    overlayBorderWidth: has('overlayBorderWidth') ? clampNumber(src.overlayBorderWidth, 0, 10, b.overlayBorderWidth, { integer: true }) : b.overlayBorderWidth,
    overlayBorderColor: has('overlayBorderColor') ? sanitizeColor(src.overlayBorderColor, b.overlayBorderColor) : b.overlayBorderColor,
    overlayBorderOpacity: has('overlayBorderOpacity') ? clampNumber(src.overlayBorderOpacity, 0, 100, b.overlayBorderOpacity, { integer: true }) : b.overlayBorderOpacity,
    edgeFadeEnabled: has('edgeFadeEnabled') ? sanitizeBool(src.edgeFadeEnabled, b.edgeFadeEnabled) : b.edgeFadeEnabled,
    edgeFadeSize: has('edgeFadeSize') ? clampNumber(src.edgeFadeSize, 0, 45, b.edgeFadeSize, { integer: true }) : b.edgeFadeSize,

    // Typography
    fontFamily: has('fontFamily') ? sanitizeText(src.fontFamily, b.fontFamily, 80) : b.fontFamily,
    customFontFamily: has('customFontFamily') ? sanitizeText(src.customFontFamily, b.customFontFamily, 120) : b.customFontFamily,
    loadGoogleFont: has('loadGoogleFont') ? sanitizeBool(src.loadGoogleFont, b.loadGoogleFont) : b.loadGoogleFont,
    fontSize: has('fontSize') ? clampNumber(src.fontSize, 10, 72, b.fontSize, { integer: true }) : b.fontSize,
    usernameFontSize: has('usernameFontSize')
      ? clampNumber(src.usernameFontSize, 10, 72, b.usernameFontSize, { integer: true, allowZero: true })
      : b.usernameFontSize,
    fontWeight: has('fontWeight') ? clampNumber(src.fontWeight, 300, 900, b.fontWeight, { integer: true }) : b.fontWeight,
    usernameFontWeight: has('usernameFontWeight') ? clampNumber(src.usernameFontWeight, 300, 900, b.usernameFontWeight, { integer: true }) : b.usernameFontWeight,
    lineHeight: has('lineHeight') ? clampNumber(src.lineHeight, 0.9, 2.4, b.lineHeight) : b.lineHeight,
    letterSpacing: has('letterSpacing') ? clampNumber(src.letterSpacing, -3, 10, b.letterSpacing) : b.letterSpacing,
    wordSpacing: has('wordSpacing') ? clampNumber(src.wordSpacing, -4, 20, b.wordSpacing) : b.wordSpacing,
    textTransform: has('textTransform') ? pickEnum(src.textTransform, ['none', 'uppercase', 'lowercase'], b.textTransform) : b.textTransform,
    usernameTransform: has('usernameTransform') ? pickEnum(src.usernameTransform, ['none', 'uppercase', 'lowercase'], b.usernameTransform) : b.usernameTransform,
    textColor: has('textColor') ? sanitizeColor(src.textColor, b.textColor) : b.textColor,
    textOpacity: has('textOpacity') ? clampNumber(src.textOpacity, 10, 100, b.textOpacity, { integer: true }) : b.textOpacity,
    textStrokeEnabled: has('textStrokeEnabled') ? sanitizeBool(src.textStrokeEnabled, b.textStrokeEnabled) : b.textStrokeEnabled,
    textStrokeWidth: has('textStrokeWidth') ? clampNumber(src.textStrokeWidth, 0, 6, b.textStrokeWidth) : b.textStrokeWidth,
    textStrokeColor: has('textStrokeColor') ? sanitizeColor(src.textStrokeColor, b.textStrokeColor) : b.textStrokeColor,
    textShadowEnabled: has('textShadowEnabled') ? sanitizeBool(src.textShadowEnabled, b.textShadowEnabled) : b.textShadowEnabled,
    textShadowX: has('textShadowX') ? clampNumber(src.textShadowX, -10, 10, b.textShadowX) : b.textShadowX,
    textShadowY: has('textShadowY') ? clampNumber(src.textShadowY, -10, 10, b.textShadowY) : b.textShadowY,
    textShadowBlur: has('textShadowBlur') ? clampNumber(src.textShadowBlur, 0, 24, b.textShadowBlur) : b.textShadowBlur,
    textShadowColor: has('textShadowColor') ? sanitizeColor(src.textShadowColor, b.textShadowColor) : b.textShadowColor,
    textShadowOpacity: has('textShadowOpacity') ? clampNumber(src.textShadowOpacity, 0, 100, b.textShadowOpacity, { integer: true }) : b.textShadowOpacity,
    wordBreak: has('wordBreak') ? pickEnum(src.wordBreak, ['break-word', 'break-all'], b.wordBreak) : b.wordBreak,

    // Message Layout & Boxes
    layoutMode: has('layoutMode') ? pickEnum(src.layoutMode, ['inline', 'stacked'], b.layoutMode) : b.layoutMode,
    messageGap: has('messageGap') ? clampNumber(src.messageGap, 0, 48, b.messageGap, { integer: true }) : b.messageGap,
    messageMaxWidth: has('messageMaxWidth')
      ? clampNumber(src.messageMaxWidth, 150, 1600, b.messageMaxWidth, { integer: true, allowZero: true })
      : b.messageMaxWidth,
    messageFullWidth: has('messageFullWidth') ? sanitizeBool(src.messageFullWidth, b.messageFullWidth) : b.messageFullWidth,
    messageBgEnabled: has('messageBgEnabled') ? sanitizeBool(src.messageBgEnabled, b.messageBgEnabled) : b.messageBgEnabled,
    messageBgColor: has('messageBgColor') ? sanitizeColor(src.messageBgColor, b.messageBgColor) : b.messageBgColor,
    messageBgOpacity: has('messageBgOpacity') ? clampNumber(src.messageBgOpacity, 0, 100, b.messageBgOpacity, { integer: true }) : b.messageBgOpacity,
    messageBgBlur: has('messageBgBlur') ? clampNumber(src.messageBgBlur, 0, 24, b.messageBgBlur, { integer: true }) : b.messageBgBlur,
    messagePaddingX: has('messagePaddingX') ? clampNumber(src.messagePaddingX, 0, 36, b.messagePaddingX, { integer: true }) : b.messagePaddingX,
    messagePaddingY: has('messagePaddingY') ? clampNumber(src.messagePaddingY, 0, 28, b.messagePaddingY, { integer: true }) : b.messagePaddingY,
    messageBorderRadius: has('messageBorderRadius') ? clampNumber(src.messageBorderRadius, 0, 36, b.messageBorderRadius, { integer: true }) : b.messageBorderRadius,
    messageBorderWidth: has('messageBorderWidth') ? clampNumber(src.messageBorderWidth, 0, 6, b.messageBorderWidth, { integer: true }) : b.messageBorderWidth,
    messageBorderColor: has('messageBorderColor') ? sanitizeColor(src.messageBorderColor, b.messageBorderColor) : b.messageBorderColor,
    messageBorderOpacity: has('messageBorderOpacity') ? clampNumber(src.messageBorderOpacity, 0, 100, b.messageBorderOpacity, { integer: true }) : b.messageBorderOpacity,
    messageAccentBarEnabled: has('messageAccentBarEnabled') ? sanitizeBool(src.messageAccentBarEnabled, b.messageAccentBarEnabled) : b.messageAccentBarEnabled,
    messageAccentBarWidth: has('messageAccentBarWidth') ? clampNumber(src.messageAccentBarWidth, 2, 10, b.messageAccentBarWidth, { integer: true }) : b.messageAccentBarWidth,
    alternateBgEnabled: has('alternateBgEnabled') ? sanitizeBool(src.alternateBgEnabled, b.alternateBgEnabled) : b.alternateBgEnabled,
    alternateBgOpacity: has('alternateBgOpacity') ? clampNumber(src.alternateBgOpacity, 0, 35, b.alternateBgOpacity, { integer: true }) : b.alternateBgOpacity,
    separator: has('separator') ? sanitizeText(src.separator, b.separator, 8) : b.separator,
    separatorColorMode: has('separatorColorMode') ? pickEnum(src.separatorColorMode, ['same-as-text', 'same-as-nick', 'custom'], b.separatorColorMode) : b.separatorColorMode,
    separatorCustomColor: has('separatorCustomColor') ? sanitizeColor(src.separatorCustomColor, b.separatorCustomColor) : b.separatorCustomColor,
    separatorGap: has('separatorGap') ? clampNumber(src.separatorGap, 0, 24, b.separatorGap, { integer: true }) : b.separatorGap,
    maxMessages: has('maxMessages') ? clampNumber(src.maxMessages, 1, 100, b.maxMessages, { integer: true }) : b.maxMessages,
    autoHideSeconds: has('autoHideSeconds') ? clampNumber(src.autoHideSeconds, 0, 600, b.autoHideSeconds, { integer: true }) : b.autoHideSeconds,
    autoHideFadeMs: has('autoHideFadeMs') ? clampNumber(src.autoHideFadeMs, 100, 3000, b.autoHideFadeMs, { integer: true }) : b.autoHideFadeMs,
    maxMessageLength: has('maxMessageLength') ? clampNumber(src.maxMessageLength, 0, 500, b.maxMessageLength, { integer: true }) : b.maxMessageLength,
    mergeConsecutive: has('mergeConsecutive') ? sanitizeBool(src.mergeConsecutive, b.mergeConsecutive) : b.mergeConsecutive,
    showTimestamps: has('showTimestamps') ? pickEnum(src.showTimestamps, ['off', 'hhmm', 'hhmmss'], b.showTimestamps) : b.showTimestamps,
    timestampColor: has('timestampColor') ? sanitizeColor(src.timestampColor, b.timestampColor) : b.timestampColor,
    timestampSize: has('timestampSize') ? clampNumber(src.timestampSize, 10, 36, b.timestampSize, { integer: true }) : b.timestampSize,

    // Usernames, Colors & Badges
    showUsernames: has('showUsernames') ? sanitizeBool(src.showUsernames, b.showUsernames) : b.showUsernames,
    usernameColorMode: has('usernameColorMode') ? pickEnum(src.usernameColorMode, ['twitch', 'twitch-readable', 'single', 'role'], b.usernameColorMode) : b.usernameColorMode,
    minUsernameBrightness: has('minUsernameBrightness') ? clampNumber(src.minUsernameBrightness, 0, 90, b.minUsernameBrightness, { integer: true }) : b.minUsernameBrightness,
    singleUsernameColor: has('singleUsernameColor') ? sanitizeColor(src.singleUsernameColor, b.singleUsernameColor) : b.singleUsernameColor,
    roleColorBroadcaster: has('roleColorBroadcaster') ? sanitizeColor(src.roleColorBroadcaster, b.roleColorBroadcaster) : b.roleColorBroadcaster,
    roleColorModerator: has('roleColorModerator') ? sanitizeColor(src.roleColorModerator, b.roleColorModerator) : b.roleColorModerator,
    roleColorVip: has('roleColorVip') ? sanitizeColor(src.roleColorVip, b.roleColorVip) : b.roleColorVip,
    roleColorSubscriber: has('roleColorSubscriber') ? sanitizeColor(src.roleColorSubscriber, b.roleColorSubscriber) : b.roleColorSubscriber,
    roleColorViewer: has('roleColorViewer') ? sanitizeColor(src.roleColorViewer, b.roleColorViewer) : b.roleColorViewer,
    showBadges: has('showBadges') ? sanitizeBool(src.showBadges, b.showBadges) : b.showBadges,
    badgeStyle: has('badgeStyle') ? pickEnum(src.badgeStyle, ['minimal-svg', 'text-tags'], b.badgeStyle) : b.badgeStyle,
    badgeSize: has('badgeSize') ? clampNumber(src.badgeSize, 10, 44, b.badgeSize, { integer: true }) : b.badgeSize,
    badgeGap: has('badgeGap') ? clampNumber(src.badgeGap, 0, 12, b.badgeGap, { integer: true }) : b.badgeGap,
    badgeBroadcaster: has('badgeBroadcaster') ? sanitizeBool(src.badgeBroadcaster, b.badgeBroadcaster) : b.badgeBroadcaster,
    badgeModerator: has('badgeModerator') ? sanitizeBool(src.badgeModerator, b.badgeModerator) : b.badgeModerator,
    badgeVip: has('badgeVip') ? sanitizeBool(src.badgeVip, b.badgeVip) : b.badgeVip,
    badgeSubscriber: has('badgeSubscriber') ? sanitizeBool(src.badgeSubscriber, b.badgeSubscriber) : b.badgeSubscriber,
    badgeFounder: has('badgeFounder') ? sanitizeBool(src.badgeFounder, b.badgeFounder) : b.badgeFounder,
    badgePartner: has('badgePartner') ? sanitizeBool(src.badgePartner, b.badgePartner) : b.badgePartner,
    badgeBits: has('badgeBits') ? sanitizeBool(src.badgeBits, b.badgeBits) : b.badgeBits,

    // Emotes & Emoji
    enableTwitchEmotes: has('enableTwitchEmotes') ? sanitizeBool(src.enableTwitchEmotes, b.enableTwitchEmotes) : b.enableTwitchEmotes,
    enable7TVEmotes: has('enable7TVEmotes') ? sanitizeBool(src.enable7TVEmotes, b.enable7TVEmotes) : b.enable7TVEmotes,
    enableBTTVEmotes: has('enableBTTVEmotes') ? sanitizeBool(src.enableBTTVEmotes, b.enableBTTVEmotes) : b.enableBTTVEmotes,
    enableFFZEmotes: has('enableFFZEmotes') ? sanitizeBool(src.enableFFZEmotes, b.enableFFZEmotes) : b.enableFFZEmotes,
    enableZeroWidthEmotes: has('enableZeroWidthEmotes') ? sanitizeBool(src.enableZeroWidthEmotes, b.enableZeroWidthEmotes) : b.enableZeroWidthEmotes,
    emoteSize: has('emoteSize') ? clampNumber(src.emoteSize, 14, 96, b.emoteSize, { integer: true }) : b.emoteSize,
    emoteScaleWithFont: has('emoteScaleWithFont') ? sanitizeBool(src.emoteScaleWithFont, b.emoteScaleWithFont) : b.emoteScaleWithFont,
    emoteFontRatio: has('emoteFontRatio') ? clampNumber(src.emoteFontRatio, 0.8, 2.5, b.emoteFontRatio) : b.emoteFontRatio,
    emoteOnlyScale: has('emoteOnlyScale') ? clampNumber(src.emoteOnlyScale, 1.0, 2.5, b.emoteOnlyScale) : b.emoteOnlyScale,
    showUnicodeEmoji: has('showUnicodeEmoji') ? sanitizeBool(src.showUnicodeEmoji, b.showUnicodeEmoji) : b.showUnicodeEmoji,
    emojiScale: has('emojiScale') ? clampNumber(src.emojiScale, 0.8, 2.0, b.emojiScale) : b.emojiScale,

    // Special Messages & Highlights
    highlightBroadcaster: has('highlightBroadcaster') ? sanitizeBool(src.highlightBroadcaster, b.highlightBroadcaster) : b.highlightBroadcaster,
    highlightBroadcasterColor: has('highlightBroadcasterColor') ? sanitizeColor(src.highlightBroadcasterColor, b.highlightBroadcasterColor) : b.highlightBroadcasterColor,
    highlightModerator: has('highlightModerator') ? sanitizeBool(src.highlightModerator, b.highlightModerator) : b.highlightModerator,
    highlightModeratorColor: has('highlightModeratorColor') ? sanitizeColor(src.highlightModeratorColor, b.highlightModeratorColor) : b.highlightModeratorColor,
    highlightVip: has('highlightVip') ? sanitizeBool(src.highlightVip, b.highlightVip) : b.highlightVip,
    highlightVipColor: has('highlightVipColor') ? sanitizeColor(src.highlightVipColor, b.highlightVipColor) : b.highlightVipColor,
    highlightFirstMessage: has('highlightFirstMessage') ? sanitizeBool(src.highlightFirstMessage, b.highlightFirstMessage) : b.highlightFirstMessage,
    highlightFirstMessageColor: has('highlightFirstMessageColor') ? sanitizeColor(src.highlightFirstMessageColor, b.highlightFirstMessageColor) : b.highlightFirstMessageColor,
    highlightChannelPoints: has('highlightChannelPoints') ? sanitizeBool(src.highlightChannelPoints, b.highlightChannelPoints) : b.highlightChannelPoints,
    highlightChannelPointsColor: has('highlightChannelPointsColor') ? sanitizeColor(src.highlightChannelPointsColor, b.highlightChannelPointsColor) : b.highlightChannelPointsColor,
    highlightMentions: has('highlightMentions') ? sanitizeBool(src.highlightMentions, b.highlightMentions) : b.highlightMentions,
    mentionColor: has('mentionColor') ? sanitizeColor(src.mentionColor, b.mentionColor) : b.mentionColor,
    highlightChannelMention: has('highlightChannelMention') ? sanitizeBool(src.highlightChannelMention, b.highlightChannelMention) : b.highlightChannelMention,
    showReplyContext: has('showReplyContext') ? sanitizeBool(src.showReplyContext, b.showReplyContext) : b.showReplyContext,
    showActionMessages: has('showActionMessages') ? sanitizeBool(src.showActionMessages, b.showActionMessages) : b.showActionMessages,
    showSystemEvents: has('showSystemEvents') ? sanitizeBool(src.showSystemEvents, b.showSystemEvents) : b.showSystemEvents,

    // Animations
    enterAnimation: has('enterAnimation') ? pickEnum(src.enterAnimation, ['none', 'fade', 'slide-up', 'slide-left', 'slide-right', 'pop', 'blur-in'], b.enterAnimation) : b.enterAnimation,
    enterDurationMs: has('enterDurationMs') ? clampNumber(src.enterDurationMs, 0, 1200, b.enterDurationMs, { integer: true }) : b.enterDurationMs,
    exitAnimation: has('exitAnimation') ? pickEnum(src.exitAnimation, ['fade', 'slide-up', 'slide-left', 'slide-right'], b.exitAnimation) : b.exitAnimation,

    // Filters & Moderation
    hideCommands: has('hideCommands') ? sanitizeBool(src.hideCommands, b.hideCommands) : b.hideCommands,
    commandPrefixes: has('commandPrefixes') ? sanitizeText(src.commandPrefixes, b.commandPrefixes, 16) : b.commandPrefixes,
    ignoredUsers: has('ignoredUsers')
      ? sanitizeStringList(src.ignoredUsers, b.ignoredUsers, { lowercase: true, maxItems: 300, maxItemLen: 40 })
      : [...b.ignoredUsers],
    blockedWords: has('blockedWords')
      ? sanitizeStringList(src.blockedWords, b.blockedWords, { lowercase: true, maxItems: 500, maxItemLen: 80 })
      : [...b.blockedWords],
    blockedWordAction: has('blockedWordAction') ? pickEnum(src.blockedWordAction, ['hide', 'mask'], b.blockedWordAction) : b.blockedWordAction,
    hideLinks: has('hideLinks') ? pickEnum(src.hideLinks, ['off', 'hide', 'replace'], b.hideLinks) : b.hideLinks,
    respectModeration: has('respectModeration') ? sanitizeBool(src.respectModeration, b.respectModeration) : b.respectModeration,
    deduplicateSpam: has('deduplicateSpam') ? sanitizeBool(src.deduplicateSpam, b.deduplicateSpam) : b.deduplicateSpam,

    // Advanced
    customCss: has('customCss') ? sanitizeText(src.customCss, b.customCss, MAX_CUSTOM_CSS_LEN) : b.customCss,
  };
}

export class ConfigStore {
  constructor(filePath, { saveDebounceMs = 250 } = {}) {
    this.filePath = filePath;
    this.saveDebounceMs = saveDebounceMs;
    this.config = sanitizeConfig({}, DEFAULT_CONFIG);
    this.saveTimer = null;
    this.dirty = false;
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw);
        this.config = sanitizeConfig(parsed, DEFAULT_CONFIG);
      } else {
        this.config = sanitizeConfig({}, DEFAULT_CONFIG);
      }
    } catch {
      this.config = sanitizeConfig({}, DEFAULT_CONFIG);
    }
    return this.get();
  }

  get() {
    return {
      ...this.config,
      ignoredUsers: [...this.config.ignoredUsers],
      blockedWords: [...this.config.blockedWords],
    };
  }

  update(patch) {
    this.config = sanitizeConfig(patch, this.config);
    this.#scheduleSave();
    return this.get();
  }

  replacePreservingConnection(nextConfig) {
    const patch = nextConfig && typeof nextConfig === 'object' ? { ...nextConfig } : {};
    delete patch.port;
    if (!Object.hasOwn(patch, 'channel') || !patch.channel) {
      patch.channel = this.config.channel;
    }
    const base = {
      ...DEFAULT_CONFIG,
      port: this.config.port,
      channel: this.config.channel,
    };
    this.config = sanitizeConfig(patch, base);
    this.#scheduleSave();
    return this.get();
  }

  reset(section = '') {
    if (section && Object.hasOwn(SECTION_KEYS, section)) {
      const patch = {};
      for (const key of SECTION_KEYS[section]) {
        patch[key] = DEFAULT_CONFIG[key];
      }
      return this.update(patch);
    }
    const keep = {
      port: this.config.port,
      channel: this.config.channel,
    };
    this.config = sanitizeConfig(keep, DEFAULT_CONFIG);
    this.#scheduleSave();
    return this.get();
  }

  #scheduleSave() {
    this.dirty = true;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flush();
    }, this.saveDebounceMs);
    this.saveTimer.unref?.();
  }

  flush() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    if (!this.dirty) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, `${JSON.stringify(this.config, null, 2)}\n`, 'utf8');
      fs.renameSync(tmpPath, this.filePath);
      this.dirty = false;
    } catch {
      // Ignore write failures during shutdown/read-only cases.
    }
  }
}
