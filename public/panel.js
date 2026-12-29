(() => {
  const state = {
    config: {},
    presets: [],
    fonts: [],
    irc: { status: 'idle', channel: '', roomId: '', lastError: '' },
    emotes: { stats: { sevenTv: 0, bttv: 0, ffz: 0 } },
    demoRunning: false,
  };

  const bindings = new Map(); // key -> Array<(value) => void>
  let pendingPatch = {};
  let patchTimer = null;
  let toastTimer = null;

  const toastEl = document.getElementById('toast');
  const ircPillEl = document.getElementById('ircStatusPill');
  const ircTextEl = document.getElementById('ircStatusText');
  const presetsGridEl = document.getElementById('presetsGrid');
  const sectionsRootEl = document.getElementById('sectionsRoot');
  const searchInputEl = document.getElementById('settingsSearch');
  const obsUrlEl = document.getElementById('obsOverlayUrl');
  const copyUrlBtn = document.getElementById('copyUrlBtn');
  const sendPackBtn = document.getElementById('sendPackBtn');
  const demoToggleBtn = document.getElementById('demoToggleBtn');
  const clearChatBtn = document.getElementById('clearChatBtn');
  const resetAllBtn = document.getElementById('resetAllBtn');
  const previewBoxEl = document.getElementById('previewBox');
  const togglePreviewBtn = document.getElementById('togglePreviewBtn');
  const importFileInput = document.getElementById('importFileInput');

  let emoteStatsEl = null;
  let channelInputEl = null;

  const overlayUrl = `${window.location.origin}/overlay`;
  obsUrlEl.textContent = overlayUrl;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2200);
  }

  function registerBinding(key, updater) {
    if (!bindings.has(key)) bindings.set(key, []);
    bindings.get(key).push(updater);
  }

  function syncBindingsFromConfig(cfg) {
    for (const [key, updaters] of bindings.entries()) {
      if (!Object.hasOwn(cfg, key)) continue;
      for (const fn of updaters) fn(cfg[key]);
    }
  }

  async function postJson(url, payload = {}) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function queueConfigPatch(patch, { immediate = false } = {}) {
    Object.assign(state.config, patch);
    Object.assign(pendingPatch, patch);
    if (patchTimer) clearTimeout(patchTimer);
    const flush = async () => {
      patchTimer = null;
      const toSend = pendingPatch;
      pendingPatch = {};
      if (Object.keys(toSend).length === 0) return;
      try {
        await postJson('/api/config', toSend);
      } catch (err) {
        showToast(`Ошибка: ${err.message}`);
      }
    };
    if (immediate) {
      flush();
    } else {
      patchTimer = setTimeout(flush, 35);
    }
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'className') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, String(v));
    }
    for (const ch of children) {
      if (ch === null || ch === undefined) continue;
      node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
    }
    return node;
  }

  // Control builders
  function makeGroup(title) {
    return el('div', { className: 'subgroup-title', text: title });
  }

  function makeToggle(key, label, hint = '') {
    const input = el('input', { type: 'checkbox' });
    input.addEventListener('change', () => {
      queueConfigPatch({ [key]: input.checked }, { immediate: true });
    });
    registerBinding(key, (v) => { input.checked = Boolean(v); });

    const labelBox = el('div', {}, [
      el('div', { text: label }),
      hint ? el('div', { className: 'ctrl-hint', text: hint }) : null,
    ]);

    const sw = el('label', { className: 'switch' }, [
      input,
      el('span', { className: 'switch-track' }),
    ]);

    return el('div', { className: 'ctrl-row inline', 'data-search': `${label} ${hint} ${key}`.toLowerCase() }, [
      labelBox,
      sw,
    ]);
  }

  function makeRange(key, label, { min, max, step = 1, unit = '', zeroLabel = '' }) {
    const range = el('input', { type: 'range', min, max, step });
    const num = el('input', { type: 'number', className: 'range-num', min: zeroLabel ? 0 : min, max, step });
    const valTag = el('span', { className: 'ctrl-hint' });

    const updateValTag = (v) => {
      valTag.textContent = zeroLabel && Number(v) === 0 ? zeroLabel : `${v}${unit}`;
    };

    const applyValue = (raw, immediate = false) => {
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) return;
      range.value = String(parsed);
      num.value = String(parsed);
      updateValTag(parsed);
      queueConfigPatch({ [key]: parsed }, { immediate });
    };

    range.addEventListener('input', () => applyValue(range.value, false));
    range.addEventListener('change', () => applyValue(range.value, true));
    num.addEventListener('change', () => applyValue(num.value, true));

    registerBinding(key, (v) => {
      range.value = String(v);
      num.value = String(v);
      updateValTag(v);
    });

    return el('div', { className: 'ctrl-row', 'data-search': `${label} ${key}`.toLowerCase() }, [
      el('div', { className: 'ctrl-label' }, [el('span', { text: label }), valTag]),
      el('div', { className: 'range-wrap' }, [
        range,
        num,
        unit ? el('span', { className: 'range-unit', text: unit }) : null,
      ]),
    ]);
  }

  function makeSelect(key, label, options) {
    const sel = el('select');
    for (const opt of options) {
      sel.appendChild(el('option', { value: opt.value, text: opt.label }));
    }
    sel.addEventListener('change', () => {
      queueConfigPatch({ [key]: sel.value }, { immediate: true });
    });
    registerBinding(key, (v) => { sel.value = String(v); });
    return el('div', { className: 'ctrl-row', 'data-search': `${label} ${key}`.toLowerCase() }, [
      el('div', { className: 'ctrl-label' }, [el('span', { text: label })]),
      sel,
    ]);
  }

  function makeColor(key, label) {
    const picker = el('input', { type: 'color' });
    const hex = el('input', { type: 'text', maxlength: 7, spellcheck: 'false' });

    const onPicker = () => {
      hex.value = picker.value;
      queueConfigPatch({ [key]: picker.value }, { immediate: false });
    };
    const onHex = () => {
      const v = hex.value.trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        picker.value = v;
        queueConfigPatch({ [key]: v }, { immediate: true });
      }
    };
    picker.addEventListener('input', onPicker);
    picker.addEventListener('change', () => queueConfigPatch({ [key]: picker.value }, { immediate: true }));
    hex.addEventListener('input', onHex);

    registerBinding(key, (v) => {
      if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) {
        picker.value = v;
        hex.value = v;
      }
    });

    return el('div', { className: 'ctrl-row inline', 'data-search': `${label} ${key}`.toLowerCase() }, [
      el('span', { text: label }),
      el('div', { className: 'color-wrap' }, [picker, hex]),
    ]);
  }

  function makeText(key, label, { placeholder = '', maxLength = 120, hint = '' } = {}) {
    const input = el('input', { type: 'text', placeholder, maxlength: maxLength, autocomplete: 'off', spellcheck: 'false' });
    input.addEventListener('input', () => {
      queueConfigPatch({ [key]: input.value }, { immediate: false });
    });
    input.addEventListener('change', () => {
      queueConfigPatch({ [key]: input.value }, { immediate: true });
    });
    registerBinding(key, (v) => {
      if (document.activeElement !== input) input.value = String(v ?? '');
    });
    return el('div', { className: 'ctrl-row', 'data-search': `${label} ${hint} ${key}`.toLowerCase() }, [
      el('div', { className: 'ctrl-label' }, [el('span', { text: label })]),
      input,
      hint ? el('div', { className: 'ctrl-hint', text: hint }) : null,
    ]);
  }

  function makeListTextarea(key, label, { placeholder = '', hint = '' } = {}) {
    const ta = el('textarea', { placeholder, rows: 3 });
    const commit = () => {
      const items = ta.value.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean);
      queueConfigPatch({ [key]: items }, { immediate: true });
    };
    ta.addEventListener('change', commit);
    ta.addEventListener('blur', commit);
    registerBinding(key, (v) => {
      if (document.activeElement !== ta) {
        ta.value = Array.isArray(v) ? v.join('\n') : '';
      }
    });
    return el('div', { className: 'ctrl-row', 'data-search': `${label} ${hint} ${key}`.toLowerCase() }, [
      el('div', { className: 'ctrl-label' }, [el('span', { text: label })]),
      ta,
      hint ? el('div', { className: 'ctrl-hint', text: hint }) : null,
    ]);
  }

  function makeSection(id, title, resetKey, openByDefault, children) {
    const resetBtn = resetKey
      ? el('button', {
          className: 'btn btn-ghost btn-xs',
          type: 'button',
          text: 'Сброс',
          onClick: async (e) => {
            e.preventDefault();
            e.stopPropagation();
            try {
              await postJson('/api/config/reset', { section: resetKey });
              showToast(`Раздел «${title}» сброшен`);
            } catch (err) {
              showToast(`Ошибка: ${err.message}`);
            }
          },
        })
      : null;

    const summary = el('summary', {}, [
      el('span', { className: 'sum-left' }, [
        el('span', { className: 'sum-chevron', text: '▶' }),
        el('span', { text: title }),
      ]),
      resetBtn,
    ]);

    const details = el('details', {
      className: 'section',
      'data-section': id,
      open: openByDefault ? '' : false,
    }, [summary, el('div', { className: 'section-body' }, children)]);
    return details;
  }

  function buildSections() {
    sectionsRootEl.innerHTML = '';

    // 1. Twitch Connection
    channelInputEl = el('input', {
      type: 'text',
      placeholder: 'например, channel_name или ссылка twitch.tv/...',
      autocomplete: 'off',
      spellcheck: 'false',
    });
    const connectChannel = () => {
      queueConfigPatch({ channel: channelInputEl.value }, { immediate: true });
      showToast('Подключаемся к каналу...');
    };
    channelInputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') connectChannel();
    });
    registerBinding('channel', (v) => {
      if (document.activeElement !== channelInputEl) channelInputEl.value = String(v || '');
    });

    sectionsRootEl.appendChild(makeSection('connection', '1. Подключение Twitch', '', true, [
      el('div', { className: 'ctrl-row', 'data-search': 'канал twitch channel подключение' }, [
        el('div', { className: 'ctrl-label' }, [el('span', { text: 'Канал Twitch (без авторизации)' })]),
        el('div', { className: 'channel-row' }, [
          channelInputEl,
          el('button', { className: 'btn btn-primary btn-sm', type: 'button', text: 'Подключить', onClick: connectChannel }),
        ]),
        el('div', { className: 'ctrl-hint', text: 'Работает в режиме чтения — OAuth-токен не нужен.' }),
      ]),
      el('div', { className: 'btn-row' }, [
        el('button', {
          className: 'btn btn-secondary btn-sm',
          type: 'button',
          text: 'Переподключить чат и смайлы',
          onClick: async () => {
            try {
              await postJson('/api/irc/reconnect');
              showToast('Переподключение выполнено');
            } catch (err) {
              showToast(`Ошибка: ${err.message}`);
            }
          },
        }),
      ]),
    ]));

    // 2. Overlay geometry
    sectionsRootEl.appendChild(makeSection('overlay', '2. Размеры, позиция и фон оверлея', 'overlay', true, [
      makeGroup('Размер и масштаб оверлея'),
      makeRange('overlayWidth', 'Ширина оверлея (0 = вся ширина OBS)', { min: 150, max: 1920, step: 10, unit: 'px', zeroLabel: 'Авто (100%)' }),
      makeRange('overlayHeight', 'Высота оверлея (0 = вся высота OBS)', { min: 100, max: 1440, step: 10, unit: 'px', zeroLabel: 'Авто (100%)' }),
      makeRange('overlayScale', 'Общий масштаб (Scale)', { min: 0.5, max: 2.5, step: 0.05, unit: '×' }),
      makeRange('overlayOpacity', 'Общая прозрачность оверлея', { min: 0, max: 100, step: 1, unit: '%' }),

      makeGroup('Выравнивание и направление'),
      el('div', { className: 'ctrl-pair' }, [
        makeSelect('horizontalAlign', 'По горизонтали', [
          { value: 'left', label: 'Слева' },
          { value: 'center', label: 'По центру' },
          { value: 'right', label: 'Справа' },
        ]),
        makeSelect('verticalAlign', 'По вертикали', [
          { value: 'bottom', label: 'Снизу' },
          { value: 'top', label: 'Сверху' },
        ]),
      ]),
      makeSelect('direction', 'Порядок сообщений', [
        { value: 'newest-bottom', label: 'Новые снизу (как в Twitch)' },
        { value: 'newest-top', label: 'Новые сверху' },
      ]),

      makeGroup('Внутренние отступы оверлея (Padding)'),
      el('div', { className: 'ctrl-quad' }, [
        makeRange('paddingTop', 'Сверху', { min: 0, max: 120, step: 1, unit: 'px' }),
        makeRange('paddingRight', 'Справа', { min: 0, max: 120, step: 1, unit: 'px' }),
        makeRange('paddingBottom', 'Снизу', { min: 0, max: 120, step: 1, unit: 'px' }),
        makeRange('paddingLeft', 'Слева', { min: 0, max: 120, step: 1, unit: 'px' }),
      ]),

      makeGroup('Фон, размытие и рамка оверлея'),
      makeToggle('overlayBgEnabled', 'Включить фон под всем чатом'),
      makeColor('overlayBgColor', 'Цвет фона'),
      makeRange('overlayBgOpacity', 'Непрозрачность фона', { min: 0, max: 100, step: 1, unit: '%' }),
      makeRange('overlayBgBlur', 'Размытие фона (Blur)', { min: 0, max: 30, step: 1, unit: 'px' }),
      makeRange('overlayBgRadius', 'Скругление углов', { min: 0, max: 48, step: 1, unit: 'px' }),
      makeRange('overlayBorderWidth', 'Толщина рамки оверлея', { min: 0, max: 10, step: 1, unit: 'px' }),
      makeColor('overlayBorderColor', 'Цвет рамки'),
      makeRange('overlayBorderOpacity', 'Непрозрачность рамки', { min: 0, max: 100, step: 1, unit: '%' }),

      makeGroup('Плавное затухание края'),
      makeToggle('edgeFadeEnabled', 'Затухание уходящих сообщений'),
      makeRange('edgeFadeSize', 'Высота градиента затухания', { min: 0, max: 45, step: 1, unit: '%' }),
    ]));

    // 3. Typography
    const fontOptions = state.fonts.length > 0
      ? state.fonts.map((f) => ({ value: f.id, label: f.label }))
      : [{ value: 'Inter', label: 'Inter' }, { value: 'Segoe UI', label: 'Segoe UI' }];

    sectionsRootEl.appendChild(makeSection('typography', '3. Шрифт, буквы, обводка и тень', 'typography', true, [
      makeGroup('Шрифт'),
      makeSelect('fontFamily', 'Выбор шрифта', fontOptions),
      makeText('customFontFamily', 'Свой шрифт (установленный в Windows или Google)', { placeholder: 'например, JetBrains Mono или SF Pro Display' }),
      makeToggle('loadGoogleFont', 'Подгружать шрифт из Google Fonts'),

      makeGroup('Размеры и жирность букв'),
      makeRange('fontSize', 'Размер текста сообщений', { min: 10, max: 72, step: 1, unit: 'px' }),
      makeRange('usernameFontSize', 'Размер ников (0 = как у текста)', { min: 10, max: 72, step: 1, unit: 'px', zeroLabel: 'Как текст' }),
      makeRange('fontWeight', 'Жирность текста', { min: 300, max: 900, step: 100 }),
      makeRange('usernameFontWeight', 'Жирность ников', { min: 300, max: 900, step: 100 }),
      makeRange('lineHeight', 'Межстрочный интервал (Line Height)', { min: 0.9, max: 2.4, step: 0.02 }),
      makeRange('letterSpacing', 'Расстояние между буквами', { min: -3, max: 10, step: 0.2, unit: 'px' }),
      makeRange('wordSpacing', 'Расстояние между словами', { min: -4, max: 20, step: 0.5, unit: 'px' }),

      makeGroup('Регистр, перенос и цвет'),
      el('div', { className: 'ctrl-pair' }, [
        makeSelect('textTransform', 'Регистр текста', [
          { value: 'none', label: 'Как в чате' },
          { value: 'uppercase', label: 'ЗАГЛАВНЫЕ' },
          { value: 'lowercase', label: 'строчные' },
        ]),
        makeSelect('usernameTransform', 'Регистр ников', [
          { value: 'none', label: 'Как в чате' },
          { value: 'uppercase', label: 'ЗАГЛАВНЫЕ' },
          { value: 'lowercase', label: 'строчные' },
        ]),
      ]),
      makeSelect('wordBreak', 'Перенос длинных слов', [
        { value: 'break-word', label: 'По словам (рекомендуется)' },
        { value: 'break-all', label: 'Разрывать любые слова' },
      ]),
      makeColor('textColor', 'Цвет текста сообщений'),
      makeRange('textOpacity', 'Непрозрачность текста', { min: 10, max: 100, step: 1, unit: '%' }),

      makeGroup('Обводка букв (Stroke)'),
      makeToggle('textStrokeEnabled', 'Включить обводку вокруг букв', 'Рисуется снаружи (paint-order: stroke fill) — буквы не худеют.'),
      makeRange('textStrokeWidth', 'Толщина обводки', { min: 0, max: 6, step: 0.2, unit: 'px' }),
      makeColor('textStrokeColor', 'Цвет обводки'),

      makeGroup('Тень букв (Shadow)'),
      makeToggle('textShadowEnabled', 'Включить тень под буквами'),
      makeRange('textShadowX', 'Смещение по X', { min: -10, max: 10, step: 0.5, unit: 'px' }),
      makeRange('textShadowY', 'Смещение по Y', { min: -10, max: 10, step: 0.5, unit: 'px' }),
      makeRange('textShadowBlur', 'Размытие тени (Blur)', { min: 0, max: 24, step: 0.5, unit: 'px' }),
      makeColor('textShadowColor', 'Цвет тени'),
      makeRange('textShadowOpacity', 'Непрозрачность тени', { min: 0, max: 100, step: 1, unit: '%' }),
    ]));

    // 4. Messages & Layout
    sectionsRootEl.appendChild(makeSection('messages', '4. Сообщения, отступы, плашки и время', 'messages', false, [
      makeGroup('Раскладка и лимиты'),
      makeSelect('layoutMode', 'Формат сообщения', [
        { value: 'inline', label: 'В одну строку: Ник: сообщение' },
        { value: 'stacked', label: 'Ник сверху, сообщение снизу' },
      ]),
      makeRange('messageGap', 'Отступ между сообщениями', { min: 0, max: 48, step: 1, unit: 'px' }),
      makeRange('messageMaxWidth', 'Макс. ширина сообщения (0 = 100%)', { min: 150, max: 1600, step: 10, unit: 'px', zeroLabel: '100%' }),
      makeToggle('messageFullWidth', 'Растягивать плашки на всю ширину'),
      makeRange('maxMessages', 'Максимум сообщений на экране', { min: 1, max: 100, step: 1 }),
      makeRange('maxMessageLength', 'Обрезка длинных сообщений (0 = без лимита)', { min: 0, max: 500, step: 10, unit: 'симв.', zeroLabel: 'Нет' }),
      makeToggle('mergeConsecutive', 'Объединять сообщения подряд от одного автора'),

      makeGroup('Разделитель после ника'),
      makeText('separator', 'Символ разделителя', { placeholder: ': ', maxLength: 8, hint: 'Можно поставить ": ", " › ", " | " или очистить.' }),
      makeSelect('separatorColorMode', 'Цвет разделителя', [
        { value: 'same-as-text', label: 'Как цвет текста' },
        { value: 'same-as-nick', label: 'Как цвет ника' },
        { value: 'custom', label: 'Свой цвет' },
      ]),
      makeColor('separatorCustomColor', 'Свой цвет разделителя'),
      makeRange('separatorGap', 'Отступ после разделителя', { min: 0, max: 24, step: 1, unit: 'px' }),

      makeGroup('Плашки под каждым сообщением'),
      makeToggle('messageBgEnabled', 'Включить подложку под сообщениями'),
      makeColor('messageBgColor', 'Цвет подложки'),
      makeRange('messageBgOpacity', 'Непрозрачность подложки', { min: 0, max: 100, step: 1, unit: '%' }),
      makeRange('messageBgBlur', 'Размытие подложки (Glass)', { min: 0, max: 24, step: 1, unit: 'px' }),
      makeRange('messagePaddingX', 'Отступ внутри по горизонтали', { min: 0, max: 36, step: 1, unit: 'px' }),
      makeRange('messagePaddingY', 'Отступ внутри по вертикали', { min: 0, max: 28, step: 1, unit: 'px' }),
      makeRange('messageBorderRadius', 'Скругление углов плашки', { min: 0, max: 36, step: 1, unit: 'px' }),
      makeRange('messageBorderWidth', 'Толщина рамки плашки', { min: 0, max: 6, step: 1, unit: 'px' }),
      makeColor('messageBorderColor', 'Цвет рамки плашки'),
      makeRange('messageBorderOpacity', 'Непрозрачность рамки', { min: 0, max: 100, step: 1, unit: '%' }),
      makeToggle('messageAccentBarEnabled', 'Цветная полоска слева (цветом ника)'),
      makeRange('messageAccentBarWidth', 'Ширина полоски', { min: 2, max: 10, step: 1, unit: 'px' }),
      makeToggle('alternateBgEnabled', 'Чередовать подсветку строк (зебра)'),
      makeRange('alternateBgOpacity', 'Яркость чередования', { min: 0, max: 35, step: 1, unit: '%' }),

      makeGroup('Время сообщения (Timestamp)'),
      makeSelect('showTimestamps', 'Формат времени', [
        { value: 'off', label: 'Выключено' },
        { value: 'hhmm', label: 'ЧЧ:ММ' },
        { value: 'hhmmss', label: 'ЧЧ:ММ:СС' },
      ]),
      makeRange('timestampSize', 'Размер времени', { min: 10, max: 36, step: 1, unit: 'px' }),
      makeColor('timestampColor', 'Цвет времени'),
    ]));

    // 5. Usernames & Badges
    sectionsRootEl.appendChild(makeSection('users', '5. Ники, цвета и значки (Badges)', 'users', false, [
      makeGroup('Никнеймы и цвета'),
      makeToggle('showUsernames', 'Показывать ники'),
      makeSelect('usernameColorMode', 'Режим цвета ников', [
        { value: 'twitch-readable', label: 'Twitch (с автоосветлением для читаемости)' },
        { value: 'twitch', label: 'Оригинальный цвет Twitch' },
        { value: 'role', label: 'По ролям (стример/мод/VIP/саб/зритель)' },
        { value: 'single', label: 'Один цвет для всех' },
      ]),
      makeRange('minUsernameBrightness', 'Мин. яркость ников (для тёмного фона)', { min: 0, max: 90, step: 1, unit: '%' }),
      makeColor('singleUsernameColor', 'Единый цвет ников'),
      makeGroup('Цвета по ролям'),
      makeColor('roleColorBroadcaster', 'Стример'),
      makeColor('roleColorModerator', 'Модератор'),
      makeColor('roleColorVip', 'VIP'),
      makeColor('roleColorSubscriber', 'Подписчик'),
      makeColor('roleColorViewer', 'Обычный зритель'),

      makeGroup('Значки ролей (Badges)'),
      makeToggle('showBadges', 'Показывать значки'),
      makeSelect('badgeStyle', 'Стиль значков', [
        { value: 'minimal-svg', label: 'Минималистичные SVG-иконки' },
        { value: 'text-tags', label: 'Текстовые теги [MOD] [VIP]' },
      ]),
      makeRange('badgeSize', 'Размер значков', { min: 10, max: 44, step: 1, unit: 'px' }),
      makeRange('badgeGap', 'Расстояние между значками', { min: 0, max: 12, step: 1, unit: 'px' }),
      makeToggle('badgeBroadcaster', 'Стример'),
      makeToggle('badgeModerator', 'Модератор'),
      makeToggle('badgeVip', 'VIP'),
      makeToggle('badgeSubscriber', 'Подписчик'),
      makeToggle('badgeFounder', 'Основатель (Founder)'),
      makeToggle('badgePartner', 'Партнёр Twitch'),
      makeToggle('badgeBits', 'Bits'),
    ]));

    // 6. Emotes & Emoji
    emoteStatsEl = el('div', { className: 'emote-stats', text: 'Смайлы загружаются...' });
    sectionsRootEl.appendChild(makeSection('emotes', '6. Смайлы и эмодзи (Twitch / 7TV / BTTV / FFZ)', 'emotes', false, [
      emoteStatsEl,
      makeToggle('enableTwitchEmotes', 'Смайлы Twitch'),
      makeToggle('enable7TVEmotes', 'Смайлы 7TV'),
      makeToggle('enableBTTVEmotes', 'Смайлы BTTV'),
      makeToggle('enableFFZEmotes', 'Смайлы FFZ'),
      makeToggle('enableZeroWidthEmotes', 'Наложение Zero-Width смайлов (7TV)'),
      makeToggle('emoteScaleWithFont', 'Масштабировать смайлы от размера шрифта'),
      makeRange('emoteFontRatio', 'Коэффициент смайла к шрифту', { min: 0.8, max: 2.5, step: 0.05, unit: '×' }),
      makeRange('emoteSize', 'Фиксированный размер смайлов', { min: 14, max: 96, step: 1, unit: 'px' }),
      makeRange('emoteOnlyScale', 'Увеличение сообщений только со смайлами', { min: 1.0, max: 2.5, step: 0.1, unit: '×' }),
      makeToggle('showUnicodeEmoji', 'Показывать обычные эмодзи (🎉 🔥 😂)'),
      makeRange('emojiScale', 'Размер обычных эмодзи', { min: 0.8, max: 2.0, step: 0.05, unit: '×' }),
    ]));

    // 7. Highlights & Events
    sectionsRootEl.appendChild(makeSection('highlights', '7. Подсветки, ответы и события', 'highlights', false, [
      makeToggle('highlightChannelPoints', 'Выделять сообщения за баллы канала'),
      makeColor('highlightChannelPointsColor', 'Цвет выделения баллов'),
      makeToggle('highlightFirstMessage', 'Подсвечивать первое сообщение зрителя'),
      makeColor('highlightFirstMessageColor', 'Цвет первого сообщения'),
      makeToggle('highlightBroadcaster', 'Подсвечивать сообщения стримера'),
      makeColor('highlightBroadcasterColor', 'Цвет стримера'),
      makeToggle('highlightModerator', 'Подсвечивать сообщения модераторов'),
      makeColor('highlightModeratorColor', 'Цвет модератора'),
      makeToggle('highlightVip', 'Подсвечивать сообщения VIP'),
      makeColor('highlightVipColor', 'Цвет VIP'),
      makeGroup('Упоминания и особые сообщения'),
      makeToggle('highlightMentions', 'Подсвечивать любые @упоминания'),
      makeToggle('highlightChannelMention', 'Выделять упоминание твоего канала (@канал)'),
      makeColor('mentionColor', 'Цвет упоминаний'),
      makeToggle('showReplyContext', 'Показывать превью ответа (↩ кому ответили)'),
      makeToggle('showActionMessages', 'Показывать /me-действия'),
      makeToggle('showSystemEvents', 'Показывать системные события (сабы, рейды)'),
    ]));

    // 8. Animations & Auto-hide
    sectionsRootEl.appendChild(makeSection('animations', '8. Анимации и автоскрытие', 'animations', false, [
      makeSelect('enterAnimation', 'Анимация появления', [
        { value: 'none', label: 'Без анимации' },
        { value: 'fade', label: 'Плавное проявление (Fade)' },
        { value: 'slide-up', label: 'Выезд снизу (Slide Up)' },
        { value: 'slide-left', label: 'Выезд справа (Slide Left)' },
        { value: 'slide-right', label: 'Выезд слева (Slide Right)' },
        { value: 'pop', label: 'Упругий масштаб (Pop)' },
        { value: 'blur-in', label: 'Из размытия (Blur In)' },
      ]),
      makeRange('enterDurationMs', 'Длительность появления', { min: 0, max: 1200, step: 20, unit: 'мс' }),
      makeGroup('Автоскрытие сообщений'),
      makeRange('autoHideSeconds', 'Скрывать сообщение через (0 = никогда)', { min: 0, max: 600, step: 1, unit: 'сек', zeroLabel: 'Никогда' }),
      makeSelect('exitAnimation', 'Анимация исчезновения', [
        { value: 'fade', label: 'Растворение (Fade)' },
        { value: 'slide-up', label: 'Уезд вверх' },
        { value: 'slide-left', label: 'Уезд влево' },
        { value: 'slide-right', label: 'Уезд вправо' },
      ]),
      makeRange('autoHideFadeMs', 'Длительность исчезновения', { min: 100, max: 3000, step: 50, unit: 'мс' }),
    ]));

    // 9. Filters & Moderation
    sectionsRootEl.appendChild(makeSection('filters', '9. Фильтры, боты и модерация', 'filters', false, [
      makeToggle('hideCommands', 'Скрывать команды чата (начинающиеся с префикса)'),
      makeText('commandPrefixes', 'Префиксы команд', { placeholder: '!', maxLength: 16, hint: 'Можно указать несколько подряд, например: !?.' }),
      makeListTextarea('ignoredUsers', 'Игнор-лист (боты / юзеры)', { placeholder: 'nightbot\nstreamelements\nmoobot', hint: 'По одному нику на строку (или через запятую).' }),
      makeListTextarea('blockedWords', 'Стоп-слова (фильтр)', { placeholder: 'слово1\nслово2', hint: 'По одному слову/фразе на строку.' }),
      makeSelect('blockedWordAction', 'Действие со стоп-словами', [
        { value: 'mask', label: 'Замазывать звёздочками (***)' },
        { value: 'hide', label: 'Полностью скрывать сообщение' },
      ]),
      makeSelect('hideLinks', 'Ссылки (http/https/www)', [
        { value: 'off', label: 'Показывать как есть' },
        { value: 'replace', label: 'Заменять на [ссылка]' },
        { value: 'hide', label: 'Удалять ссылку из текста' },
      ]),
      makeToggle('respectModeration', 'Синхронизация с модерацией Twitch (CLEARMSG / CLEARCHAT)'),
      makeToggle('deduplicateSpam', 'Скрывать повторяющийся спам подряд'),
    ]));

    // 10. Advanced / CSS / Import / Export / Custom test
    const cssArea = el('textarea', {
      className: 'code-area',
      placeholder: '/* Например:\n.chat-msg { transition: transform 0.2s; }\n.msg-username { text-shadow: 0 0 8px currentColor; }\n*/',
      spellcheck: 'false',
    });
    cssArea.addEventListener('change', () => {
      queueConfigPatch({ customCss: cssArea.value }, { immediate: true });
    });
    registerBinding('customCss', (v) => {
      if (document.activeElement !== cssArea) cssArea.value = String(v || '');
    });

    const testNickInput = el('input', { type: 'text', placeholder: 'Ник', value: 'Streamer', style: 'max-width:110px' });
    const testTextInput = el('input', { type: 'text', placeholder: 'Текст тестового сообщения...' });

    sectionsRootEl.appendChild(makeSection('advanced', '10. Свой CSS, Импорт / Экспорт и Тесты', 'advanced', false, [
      makeGroup('Тестовые сообщения'),
      el('div', { className: 'test-msg-row' }, [
        testNickInput,
        testTextInput,
        el('button', {
          className: 'btn btn-primary btn-sm',
          type: 'button',
          text: 'Отправить',
          onClick: async () => {
            const text = testTextInput.value.trim();
            if (!text) return;
            await postJson('/api/chat/test', {
              type: 'custom',
              displayName: testNickInput.value.trim() || 'Viewer',
              color: '#63b868',
              text,
            });
            testTextInput.value = '';
          },
        }),
      ]),
      el('div', { className: 'btn-row' }, [
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Короткое', onClick: () => postJson('/api/chat/test', { type: 'short' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Длинное с 🎉', onClick: () => postJson('/api/chat/test', { type: 'long' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Модератор', onClick: () => postJson('/api/chat/test', { type: 'mod' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Первое', onClick: () => postJson('/api/chat/test', { type: 'first' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'За баллы', onClick: () => postJson('/api/chat/test', { type: 'highlight' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Ответ (Reply)', onClick: () => postJson('/api/chat/test', { type: 'reply' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: '/me действие', onClick: () => postJson('/api/chat/test', { type: 'action' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Команда !', onClick: () => postJson('/api/chat/test', { type: 'command' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Смайлы Twitch', onClick: () => postJson('/api/chat/test', { type: 'emotes' }) }),
        el('button', { className: 'btn btn-sm', type: 'button', text: 'Саб (система)', onClick: () => postJson('/api/chat/test', { type: 'system' }) }),
      ]),

      makeGroup('Импорт / Экспорт настроек'),
      el('div', { className: 'btn-row' }, [
        el('button', {
          className: 'btn btn-secondary btn-sm',
          type: 'button',
          text: 'Экспорт JSON',
          onClick: () => {
            window.location.href = '/api/config/export';
          },
        }),
        el('button', {
          className: 'btn btn-secondary btn-sm',
          type: 'button',
          text: 'Импорт JSON',
          onClick: () => importFileInput.click(),
        }),
      ]),

      makeGroup('Пользовательский CSS (для полного контроля)'),
      cssArea,
      el('div', { className: 'btn-row' }, [
        el('button', {
          className: 'btn btn-primary btn-sm',
          type: 'button',
          text: 'Применить CSS',
          onClick: () => {
            queueConfigPatch({ customCss: cssArea.value }, { immediate: true });
            showToast('CSS применён');
          },
        }),
      ]),
    ]));
  }

  function renderPresets() {
    presetsGridEl.innerHTML = '';
    for (const preset of state.presets) {
      const btn = el('button', {
        className: 'preset-btn',
        type: 'button',
        onClick: async () => {
          try {
            await postJson('/api/config/preset', { presetId: preset.id });
            showToast(`Пресет «${preset.name}» применён`);
          } catch (err) {
            showToast(`Ошибка: ${err.message}`);
          }
        },
      }, [
        el('strong', { text: preset.name }),
        el('span', { text: preset.description }),
      ]);
      presetsGridEl.appendChild(btn);
    }
  }

  function renderIrcStatus() {
    const { status, channel, lastError } = state.irc || {};
    ircPillEl.className = `status-pill status-${status || 'idle'}`;
    if (status === 'connected') {
      ircTextEl.textContent = `#${channel}`;
    } else if (status === 'connecting') {
      ircTextEl.textContent = 'Подключение...';
    } else if (status === 'reconnecting') {
      ircTextEl.textContent = 'Переподключение...';
    } else if (status === 'error') {
      ircTextEl.textContent = lastError || 'Ошибка IRC';
    } else {
      ircTextEl.textContent = 'Канал не задан';
    }
  }

  function renderEmoteStats() {
    if (!emoteStatsEl) return;
    const stats = state.emotes?.stats || { sevenTv: 0, bttv: 0, ffz: 0 };
    emoteStatsEl.textContent = `Загружено смайлов — 7TV: ${stats.sevenTv}, BTTV: ${stats.bttv}, FFZ: ${stats.ffz}`;
  }

  function renderDemoBtn() {
    if (state.demoRunning) {
      demoToggleBtn.textContent = 'Стоп демо';
      demoToggleBtn.classList.add('btn-active');
    } else {
      demoToggleBtn.textContent = 'Авто-демо';
      demoToggleBtn.classList.remove('btn-active');
    }
  }

  // Search filter
  searchInputEl.addEventListener('input', () => {
    const q = searchInputEl.value.trim().toLowerCase();
    const sections = sectionsRootEl.querySelectorAll('details.section');
    sections.forEach((sec) => {
      const rows = sec.querySelectorAll('[data-search]');
      if (!q) {
        sec.classList.remove('hidden');
        rows.forEach((r) => r.classList.remove('hidden'));
        return;
      }
      let anyVisible = false;
      rows.forEach((r) => {
        const hit = (r.dataset.search || '').includes(q);
        r.classList.toggle('hidden', !hit);
        if (hit) anyVisible = true;
      });
      const titleHit = (sec.querySelector('summary')?.textContent || '').toLowerCase().includes(q);
      if (titleHit && !anyVisible) {
        rows.forEach((r) => r.classList.remove('hidden'));
        anyVisible = true;
      }
      sec.classList.toggle('hidden', !anyVisible);
      if (anyVisible) sec.open = true;
    });
  });

  // Top / preview controls
  copyUrlBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(overlayUrl);
      showToast('URL скопирован в буфер обмена');
    } catch {
      showToast(overlayUrl);
    }
  });

  sendPackBtn.addEventListener('click', async () => {
    try {
      await postJson('/api/chat/test', { type: 'screenshot-pack' });
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  demoToggleBtn.addEventListener('click', async () => {
    try {
      const res = await postJson('/api/chat/demo', { enabled: !state.demoRunning });
      state.demoRunning = Boolean(res.demoRunning);
      renderDemoBtn();
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  clearChatBtn.addEventListener('click', async () => {
    try {
      await postJson('/api/chat/clear');
      showToast('Чат очищен');
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  resetAllBtn.addEventListener('click', async () => {
    try {
      await postJson('/api/config/reset', {});
      showToast('Все настройки стиля сброшены');
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  document.querySelectorAll('.swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.swatch').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      previewBoxEl.className = `preview-box bg-${btn.dataset.bg}`;
    });
  });

  togglePreviewBtn.addEventListener('click', () => {
    const collapsed = previewBoxEl.classList.toggle('hidden');
    togglePreviewBtn.textContent = collapsed ? 'Показать' : 'Свернуть';
  });

  importFileInput.addEventListener('change', async () => {
    const file = importFileInput.files?.[0];
    importFileInput.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await postJson('/api/config/import', parsed);
      showToast('Настройки импортированы');
    } catch (err) {
      showToast(`Ошибка импорта: ${err.message}`);
    }
  });

  // SSE subscription
  function connectSse() {
    const es = new EventSource('/api/events');

    es.addEventListener('init', (event) => {
      const data = JSON.parse(event.data);
      const firstInit = sectionsRootEl.children.length === 0;
      state.config = data.config || {};
      state.presets = data.presets || [];
      state.fonts = data.fonts || [];
      state.irc = data.irc || state.irc;
      state.emotes = data.emotes || state.emotes;
      state.demoRunning = Boolean(data.demoRunning);

      if (firstInit) {
        buildSections();
        renderPresets();
      }
      syncBindingsFromConfig(state.config);
      renderIrcStatus();
      renderEmoteStats();
      renderDemoBtn();
    });

    es.addEventListener('config', (event) => {
      state.config = JSON.parse(event.data);
      syncBindingsFromConfig(state.config);
    });

    es.addEventListener('irc', (event) => {
      state.irc = JSON.parse(event.data);
      renderIrcStatus();
    });

    es.addEventListener('emotes', (event) => {
      state.emotes = JSON.parse(event.data);
      renderEmoteStats();
    });

    es.addEventListener('demo', (event) => {
      const payload = JSON.parse(event.data);
      state.demoRunning = Boolean(payload.running);
      renderDemoBtn();
    });
  }

  connectSse();
})();
