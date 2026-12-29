import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ChatEngine } from '../src/chat-engine.js';

test('ChatEngine manages ring buffer, deletion, user clear, and full clear', () => {
  const engine = new ChatEngine({ maxBuffer: 5 });

  for (let i = 1; i <= 7; i += 1) {
    engine.addMessage({ id: `m${i}`, userId: i % 2 === 0 ? 'u2' : 'u1', login: i % 2 === 0 ? 'bob' : 'alice', text: `msg ${i}` });
  }
  assert.equal(engine.getMessages().length, 5);
  assert.equal(engine.getMessages()[0].id, 'm3');

  engine.deleteMessage('m4');
  assert.equal(engine.getMessages().some((m) => m.id === 'm4'), false);

  engine.clearUserMessages({ login: 'alice' });
  assert.equal(engine.getMessages().some((m) => m.login === 'alice'), false);

  engine.clearAll();
  assert.equal(engine.getMessages().length, 0);
});

test('ChatEngine sends screenshot pack and custom test messages', () => {
  const engine = new ChatEngine();
  const pack = engine.sendTestMessage({ type: 'screenshot-pack' });
  assert.equal(pack.length, 5);
  assert.equal(engine.getMessages().length, 5);

  const custom = engine.sendTestMessage({ type: 'custom', displayName: 'Tester', text: 'Привет!' });
  assert.equal(custom.displayName, 'Tester');
  assert.equal(custom.text, 'Привет!');
  assert.equal(custom.isTest, true);
});
