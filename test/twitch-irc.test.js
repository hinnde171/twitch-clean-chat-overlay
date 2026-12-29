import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractBadges, parseEmotesTag, parseIrcLine, unescapeTagValue } from '../src/twitch-irc.js';

test('unescapeTagValue handles Twitch IRC escape sequences', () => {
  assert.equal(unescapeTagValue('hello\\sworld\\:test\\\\slash'), 'hello world;test\\slash');
  assert.equal(unescapeTagValue(''), '');
});

test('extractBadges parses roles and raw map', () => {
  const b = extractBadges('broadcaster/1,founder/0,partner/1,bits/100');
  assert.equal(b.broadcaster, true);
  assert.equal(b.founder, true);
  assert.equal(b.subscriber, true);
  assert.equal(b.partner, true);
  assert.equal(b.bits, true);
  assert.equal(b.moderator, false);
  assert.equal(b.raw.bits, '100');
});

test('parseEmotesTag parses and sorts ranges', () => {
  const ranges = parseEmotesTag('425618:6-8/25:0-4,10-14');
  assert.deepEqual(ranges, [
    { id: '25', start: 0, end: 4 },
    { id: '425618', start: 6, end: 8 },
    { id: '25', start: 10, end: 14 },
  ]);
});

test('parseIrcLine parses PRIVMSG with reply, emotes, first-msg, and highlight', () => {
  const line =
    '@badges=moderator/1,subscriber/12;color=#00E58F;display-name=KotoStreamer;emotes=25:0-4;first-msg=1;id=abc-123;msg-id=highlighted-message;reply-parent-display-name=Streamer;reply-parent-msg-body=Привет\\sвсем;reply-parent-msg-id=par-1;tmi-sent-ts=1700000000000;user-id=42 :kotostreamer!kotostreamer@kotostreamer.tmi.twitch.tv PRIVMSG #demochannel :Kappa тест';

  const parsed = parseIrcLine(line);
  assert.equal(parsed.command, 'PRIVMSG');
  assert.equal(parsed.chatMessage.id, 'abc-123');
  assert.equal(parsed.chatMessage.displayName, 'KotoStreamer');
  assert.equal(parsed.chatMessage.color, '#00E58F');
  assert.equal(parsed.chatMessage.firstMsg, true);
  assert.equal(parsed.chatMessage.highlighted, true);
  assert.equal(parsed.chatMessage.badges.moderator, true);
  assert.deepEqual(parsed.chatMessage.twitchEmotes, [{ id: '25', start: 0, end: 4 }]);
  assert.deepEqual(parsed.chatMessage.reply, {
    parentMsgId: 'par-1',
    parentDisplayName: 'Streamer',
    parentMsgBody: 'Привет всем',
  });
});

test('parseIrcLine parses ACTION, ROOMSTATE, CLEARMSG, CLEARCHAT, and USERNOTICE', () => {
  const action = parseIrcLine(':alice!alice@alice.tmi.twitch.tv PRIVMSG #test :\x01ACTION машет рукой\x01');
  assert.equal(action.chatMessage.isAction, true);
  assert.equal(action.chatMessage.text, 'машет рукой');

  const rs = parseIrcLine('@room-id=98765 :tmi.twitch.tv ROOMSTATE #demochannel');
  assert.deepEqual(rs.roomState, { channel: 'demochannel', roomId: '98765' });

  const del = parseIrcLine('@target-msg-id=del-42 :tmi.twitch.tv CLEARMSG #demochannel :spam');
  assert.deepEqual(del.deleteMessage, { messageId: 'del-42' });

  const ban = parseIrcLine('@target-user-id=777 :tmi.twitch.tv CLEARCHAT #demochannel :badguy');
  assert.deepEqual(ban.clearChat, { userId: '777', login: 'badguy', clearAll: false });

  const wipe = parseIrcLine(':tmi.twitch.tv CLEARCHAT #demochannel');
  assert.deepEqual(wipe.clearChat, { userId: '', login: '', clearAll: true });

  const sub = parseIrcLine('@msg-id=sub;display-name=Bob;system-msg=Bob\\ssubscribed! :tmi.twitch.tv USERNOTICE #demochannel');
  assert.equal(sub.systemEvent.isSystem, true);
  assert.equal(sub.systemEvent.text, 'Bob subscribed!');
});
