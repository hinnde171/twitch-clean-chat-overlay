import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { GOOGLE_FONTS, PRESETS, getPresetById } from './presets.js';

const MAX_BODY_BYTES = 128 * 1024;
const SSE_KEEPALIVE_MS = 25 * 1000;

const STATIC_ROUTES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/overlay': { file: 'overlay.html', type: 'text/html; charset=utf-8' },
  '/overlay.html': { file: 'overlay.html', type: 'text/html; charset=utf-8' },
  '/panel.css': { file: 'panel.css', type: 'text/css; charset=utf-8' },
  '/panel.js': { file: 'panel.js', type: 'text/javascript; charset=utf-8' },
  '/overlay.css': { file: 'overlay.css', type: 'text/css; charset=utf-8' },
  '/overlay.js': { file: 'overlay.js', type: 'text/javascript; charset=utf-8' },
};

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Слишком большой запрос'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Некорректный JSON'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

export function createHttpServer({ configStore, chatEngine, ircClient, emoteStore, publicDir }) {
  const sseClients = new Set();

  function getSnapshot() {
    return {
      config: configStore.get(),
      presets: PRESETS.map(({ id, name, description }) => ({ id, name, description })),
      fonts: GOOGLE_FONTS,
      irc: ircClient.getStatus(),
      emotes: emoteStore.getCatalog(),
      messages: chatEngine.getMessages(),
      demoRunning: chatEngine.isDemoRunning(),
    };
  }

  function broadcastEvent(eventName, payload) {
    if (sseClients.size === 0) return;
    const chunk = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(chunk);
      } catch {
        sseClients.delete(res);
      }
    }
  }

  const keepaliveTimer = setInterval(() => {
    for (const res of sseClients) {
      try {
        res.write(': ping\n\n');
      } catch {
        sseClients.delete(res);
      }
    }
  }, SSE_KEEPALIVE_MS);
  keepaliveTimer.unref?.();

  const server = http.createServer(async (req, res) => {
    const method = req.method || 'GET';
    let pathname = '/';
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      pathname = url.pathname;
    } catch {
      sendJson(res, 400, { ok: false, error: 'Некорректный URL' });
      return;
    }

    // Static assets
    if (method === 'GET' && Object.hasOwn(STATIC_ROUTES, pathname)) {
      const asset = STATIC_ROUTES[pathname];
      const filePath = path.join(publicDir, asset.file);
      try {
        const content = fs.readFileSync(filePath);
        res.writeHead(200, {
          'Content-Type': asset.type,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        });
        res.end(content);
      } catch {
        sendJson(res, 404, { ok: false, error: 'Файл не найден' });
      }
      return;
    }

    // SSE stream
    if (method === 'GET' && pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write(`event: init\ndata: ${JSON.stringify(getSnapshot())}\n\n`);
      sseClients.add(res);
      req.on('close', () => {
        sseClients.delete(res);
      });
      return;
    }

    // REST API
    if (method === 'GET' && pathname === '/api/state') {
      sendJson(res, 200, getSnapshot());
      return;
    }

    if (method === 'POST' && pathname === '/api/config') {
      try {
        const body = await readJsonBody(req);
        const prevChannel = configStore.get().channel;
        const nextConfig = configStore.update(body);
        if (body && typeof body === 'object' && Object.hasOwn(body, 'channel') && nextConfig.channel !== prevChannel) {
          emoteStore.loadChannel('');
          ircClient.configure(nextConfig.channel);
        }
        broadcastEvent('config', nextConfig);
        sendJson(res, 200, { ok: true, config: nextConfig });
      } catch (err) {
        sendJson(res, err?.statusCode || 400, {
          ok: false,
          error: err?.message || 'Ошибка сохранения настроек',
        });
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/config/preset') {
      try {
        const body = await readJsonBody(req);
        const preset = getPresetById(body?.presetId);
        if (!preset) {
          sendJson(res, 404, { ok: false, error: 'Пресет не найден' });
          return;
        }
        const nextConfig = configStore.replacePreservingConnection(preset.settings);
        broadcastEvent('config', nextConfig);
        sendJson(res, 200, { ok: true, presetId: preset.id, config: nextConfig });
      } catch (err) {
        sendJson(res, err?.statusCode || 400, { ok: false, error: err?.message || 'Ошибка применения пресета' });
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/config/reset') {
      try {
        const body = await readJsonBody(req);
        const nextConfig = configStore.reset(typeof body?.section === 'string' ? body.section : '');
        broadcastEvent('config', nextConfig);
        sendJson(res, 200, { ok: true, config: nextConfig });
      } catch (err) {
        sendJson(res, err?.statusCode || 400, { ok: false, error: err?.message || 'Ошибка сброса' });
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/config/import') {
      try {
        const body = await readJsonBody(req);
        const imported = body && typeof body === 'object' && body.config && typeof body.config === 'object'
          ? body.config
          : body;
        const prevChannel = configStore.get().channel;
        const nextConfig = configStore.replacePreservingConnection(imported);
        if (nextConfig.channel !== prevChannel) {
          emoteStore.loadChannel('');
          ircClient.configure(nextConfig.channel);
        }
        broadcastEvent('config', nextConfig);
        sendJson(res, 200, { ok: true, config: nextConfig });
      } catch (err) {
        sendJson(res, err?.statusCode || 400, { ok: false, error: err?.message || 'Ошибка импорта настроек' });
      }
      return;
    }

    if (method === 'GET' && pathname === '/api/config/export') {
      const cfg = configStore.get();
      delete cfg.port;
      sendJson(res, 200, cfg, {
        'Content-Disposition': 'attachment; filename="twitch-clean-chat-config.json"',
      });
      return;
    }

    if (method === 'POST' && pathname === '/api/chat/test') {
      try {
        const body = await readJsonBody(req);
        const result = chatEngine.sendTestMessage(body || {});
        sendJson(res, 200, { ok: true, result });
      } catch (err) {
        sendJson(res, err?.statusCode || 400, { ok: false, error: err?.message || 'Ошибка отправки теста' });
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/chat/demo') {
      try {
        const body = await readJsonBody(req);
        const wantEnabled = typeof body?.enabled === 'boolean'
          ? body.enabled
          : !chatEngine.isDemoRunning();
        if (wantEnabled) {
          chatEngine.startDemo(body?.intervalMs || 1800);
        } else {
          chatEngine.stopDemo();
        }
        sendJson(res, 200, { ok: true, demoRunning: chatEngine.isDemoRunning() });
      } catch (err) {
        sendJson(res, err?.statusCode || 400, { ok: false, error: err?.message || 'Ошибка демо-режима' });
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/chat/clear') {
      chatEngine.clearAll();
      sendJson(res, 200, { ok: true });
      return;
    }

    if (method === 'POST' && pathname === '/api/irc/reconnect') {
      const cfg = configStore.get();
      if (cfg.channel) {
        ircClient.configure(cfg.channel, { forceReconnect: true });
        if (ircClient.getStatus().roomId) {
          emoteStore.loadChannel(ircClient.getStatus().roomId, { force: true });
        }
      }
      sendJson(res, 200, { ok: true, irc: ircClient.getStatus() });
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Не найдено' });
  });

  function start(port) {
    return new Promise((resolve, reject) => {
      const onError = (err) => {
        server.off('listening', onListening);
        reject(err);
      };
      const onListening = () => {
        server.off('error', onError);
        resolve(server.address());
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port, '127.0.0.1');
    });
  }

  function close() {
    clearInterval(keepaliveTimer);
    for (const res of sseClients) {
      try {
        res.end();
      } catch {
        // Ignore already-closed connections.
      }
    }
    sseClients.clear();
    return new Promise((resolve) => {
      if (!server.listening) {
        resolve();
        return;
      }
      server.close(() => resolve());
    });
  }

  return {
    server,
    start,
    close,
    broadcastEvent,
  };
}
