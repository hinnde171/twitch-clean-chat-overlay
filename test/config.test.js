import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { ConfigStore, DEFAULT_CONFIG, normalizeChannel, sanitizeConfig } from '../src/config.js';
import { PRESETS, getPresetById } from '../src/presets.js';

test('normalizeChannel cleans URLs, prefixes, and uppercase', () => {
  assert.equal(normalizeChannel('https://www.twitch.tv/DemoChannel?referrer=raid'), 'demochannel');
  assert.equal(normalizeChannel('  @#My_Channel! '), 'my_channel');
  assert.equal(normalizeChannel(''), '');
  assert.equal(normalizeChannel(null), '');
});

test('sanitizeConfig clamps numeric values, colors, enums, and lists', () => {
  const cfg = sanitizeConfig({
    fontSize: 999,
    overlayScale: 0.1,
    overlayWidth: 0,
    overlayBgColor: '#ABC',
    textColor: 'not-a-color',
    horizontalAlign: 'diagonal',
    ignoredUsers: 'NightBot, StreamElements\nmoobot;nightbot',
    blockedWords: ['  BadWord ', ''],
    hideLinks: 'replace',
    textStrokeEnabled: 'true',
  });

  assert.equal(cfg.fontSize, 72);
  assert.equal(cfg.overlayScale, 0.5);
  assert.equal(cfg.overlayWidth, 0);
  assert.equal(cfg.overlayBgColor, '#aabbcc');
  assert.equal(cfg.textColor, DEFAULT_CONFIG.textColor);
  assert.equal(cfg.horizontalAlign, DEFAULT_CONFIG.horizontalAlign);
  assert.deepEqual(cfg.ignoredUsers, ['nightbot', 'streamelements', 'moobot']);
  assert.deepEqual(cfg.blockedWords, ['badword']);
  assert.equal(cfg.hideLinks, 'replace');
  assert.equal(cfg.textStrokeEnabled, true);
});

test('ConfigStore persists flushed updates and resets section safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tcco-cfg-'));
  const filePath = path.join(tmpDir, 'config.json');

  try {
    const store = new ConfigStore(filePath, { saveDebounceMs: 50 });
    store.update({ channel: 'demochannel', fontSize: 30, textStrokeEnabled: true });
    store.flush();

    const reloaded = new ConfigStore(filePath);
    const loaded = reloaded.load();
    assert.equal(loaded.channel, 'demochannel');
    assert.equal(loaded.fontSize, 30);
    assert.equal(loaded.textStrokeEnabled, true);

    const resetTypo = reloaded.reset('typography');
    assert.equal(resetTypo.fontSize, DEFAULT_CONFIG.fontSize);
    assert.equal(resetTypo.textStrokeEnabled, DEFAULT_CONFIG.textStrokeEnabled);
    assert.equal(resetTypo.channel, 'demochannel');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('all built-in presets are valid and sanitize cleanly', () => {
  assert.ok(PRESETS.length >= 5);
  assert.ok(getPresetById('clean'));
  for (const preset of PRESETS) {
    const merged = sanitizeConfig(preset.settings, DEFAULT_CONFIG);
    assert.equal(merged.port, 3738);
    assert.ok(merged.fontSize >= 10 && merged.fontSize <= 72);
  }
});
