import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ChatEngine } from '../src/chat-engine.js';
import { ConfigStore } from '../src/config.js';
import { EmoteStore } from '../src/emote-store.js';
import { createHttpServer } from '../src/http-server.js';
import { TwitchIrcClient } from '../src/twitch-irc.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../public');

test('HTTP server serves static assets, API config/preset/test, and SSE events', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tcco-http-'));
  const configStore = new ConfigStore(path.join(tmpDir, 'config.json'), { saveDebounceMs: 5000 });
  const chatEngine = new ChatEngine();
  const emoteStore = new EmoteStore({ fetchImpl: null });
  const ircClient = new TwitchIrcClient({ WebSocketImpl: null });

  const srv = createHttpServer({
    configStore,
    chatEngine,
    ircClient,
    emoteStore,
    publicDir: PUBLIC_DIR,
  });

  chatEngine.on('message', (msg) => srv.broadcastEvent('message', msg));
  chatEngine.on('clear_all', (p) => srv.broadcastEvent('clear_all', p));

  const addr = await srv.start(0);
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    // Static routes
    const panelRes = await fetch(`${baseUrl}/`);
    assert.equal(panelRes.status, 200);
    assert.match(panelRes.headers.get('content-type') || '', /text\/html/);

    const overlayRes = await fetch(`${baseUrl}/overlay`);
    assert.equal(overlayRes.status, 200);
    assert.match(overlayRes.headers.get('content-type') || '', /text\/html/);

    const jsRes = await fetch(`${baseUrl}/overlay.js`);
    assert.equal(jsRes.status, 200);

    // State
    const stateRes = await fetch(`${baseUrl}/api/state`);
    assert.equal(stateRes.status, 200);
    const state = await stateRes.json();
    assert.equal(state.config.fontSize, 22);
    assert.ok(state.presets.length >= 5);

    // Update config
    const cfgRes = await fetch(`${baseUrl}/api/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fontSize: 28, textStrokeEnabled: true }),
    });
    assert.equal(cfgRes.status, 200);
    const cfgData = await cfgRes.json();
    assert.equal(cfgData.config.fontSize, 28);
    assert.equal(cfgData.config.textStrokeEnabled, true);

    // Apply preset
    const presetRes = await fetch(`${baseUrl}/api/config/preset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ presetId: 'glass' }),
    });
    assert.equal(presetRes.status, 200);
    const presetData = await presetRes.json();
    assert.equal(presetData.config.messageBgEnabled, true);

    // Export config
    const exportRes = await fetch(`${baseUrl}/api/config/export`);
    assert.equal(exportRes.status, 200);
    const exported = await exportRes.json();
    assert.equal(exported.port, undefined);
    assert.equal(exported.messageBgEnabled, true);

    // SSE init + live message
    const ac = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/events`, { signal: ac.signal });
    assert.equal(sseRes.status, 200);
    assert.match(sseRes.headers.get('content-type') || '', /text\/event-stream/);
    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    const firstChunk = await reader.read();
    const firstText = decoder.decode(firstChunk.value);
    assert.match(firstText, /event: init/);

    // Send test message & clear
    const testRes = await fetch(`${baseUrl}/api/chat/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'short' }),
    });
    assert.equal(testRes.status, 200);

    const secondChunk = await reader.read();
    const secondText = decoder.decode(secondChunk.value);
    assert.match(secondText, /event: message/);

    const clearRes = await fetch(`${baseUrl}/api/chat/clear`, { method: 'POST' });
    assert.equal(clearRes.status, 200);

    ac.abort();
  } finally {
    chatEngine.dispose();
    ircClient.disconnect();
    await srv.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
