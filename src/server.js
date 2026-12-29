import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChatEngine } from './chat-engine.js';
import { ConfigStore } from './config.js';
import { EmoteStore } from './emote-store.js';
import { createHttpServer } from './http-server.js';
import { TwitchIrcClient } from './twitch-irc.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'config.json');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const configStore = new ConfigStore(CONFIG_PATH);
const initialConfig = configStore.load();

const chatEngine = new ChatEngine();
const emoteStore = new EmoteStore();
const ircClient = new TwitchIrcClient();

const http = createHttpServer({
  configStore,
  chatEngine,
  ircClient,
  emoteStore,
  publicDir: PUBLIC_DIR,
});

ircClient.on('message', (msg) => {
  chatEngine.addMessage(msg);
});

ircClient.on('system_event', (evt) => {
  chatEngine.addSystemEvent(evt);
});

ircClient.on('delete_message', ({ messageId }) => {
  if (configStore.get().respectModeration) {
    chatEngine.deleteMessage(messageId);
  }
});

ircClient.on('clear_chat', ({ userId, login, clearAll }) => {
  if (!configStore.get().respectModeration) return;
  if (clearAll) {
    chatEngine.clearAll();
  } else {
    chatEngine.clearUserMessages({ userId, login });
  }
});

ircClient.on('roomstate', ({ roomId }) => {
  emoteStore.loadChannel(roomId);
});

ircClient.on('status', (status) => {
  http.broadcastEvent('irc', status);
});

emoteStore.on('updated', (catalog) => {
  http.broadcastEvent('emotes', catalog);
});

chatEngine.on('message', (msg) => {
  http.broadcastEvent('message', msg);
});

chatEngine.on('delete_message', (payload) => {
  http.broadcastEvent('delete_message', payload);
});

chatEngine.on('clear_user', (payload) => {
  http.broadcastEvent('clear_user', payload);
});

chatEngine.on('clear_all', (payload) => {
  http.broadcastEvent('clear_all', payload);
});

chatEngine.on('demo', (payload) => {
  http.broadcastEvent('demo', payload);
});

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  chatEngine.dispose();
  ircClient.disconnect();
  configStore.flush();
  await http.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

try {
  const address = await http.start(initialConfig.port);
  const port = typeof address === 'object' && address ? address.port : initialConfig.port;

  emoteStore.loadGlobal().catch(() => {});

  if (initialConfig.channel) {
    ircClient.configure(initialConfig.channel);
  }

  console.log('');
  console.log('=======================================================');
  console.log('  Twitch Clean Chat Overlay запущен!');
  console.log(`  Панель настроек / OBS Dock : http://127.0.0.1:${port}/`);
  console.log(`  Оверлей OBS                : http://127.0.0.1:${port}/overlay`);
  console.log('=======================================================');
  console.log('');
} catch (err) {
  if (err && err.code === 'EADDRINUSE') {
    console.error(
      `[Ошибка] Порт ${initialConfig.port} уже занят — возможно, плагин уже запущен.`,
    );
    chatEngine.dispose();
    ircClient.disconnect();
    process.exit(0);
  }
  console.error('[Ошибка запуска]', err);
  process.exit(1);
}
