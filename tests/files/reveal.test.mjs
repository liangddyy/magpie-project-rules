import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { symlink, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fixture } from '../helpers.mjs';
import { explorerArguments, revealDocument } from '../../src/files/reveal-document.mjs';

test('Explorer arguments quote the whole absolute path including spaces, commas and shell metacharacters', () => {
  const target = 'C:\\项目, sample=one\\rules & notes.md';
  assert.deepEqual(explorerArguments(target), ['/select,', '"' + target + '"']);
  for (const target of ['relative.md', 'C:relative.md', 'C:\\bad"name.md', 'C:\\bad\nname.md', '\\\\?\\C:\\device.md']) assert.throws(() => explorerArguments(target), { code: 'unsafe-path' });
});

test('reveal validates a local document and only acknowledges its spawned process', { skip: process.platform !== 'win32' }, async context => {
  const root = await fixture(context, { 'docs, sample/规则 & note.md': '' });
  const child = new EventEmitter(); let unreferenced = false; child.unref = () => { unreferenced = true; };
  let launchArguments; let entered;
  const launched = new Promise(resolve => { entered = resolve; });
  const promise = revealDocument(root, 'docs, sample/规则 & note.md', { windowsRoot: 'C:\\Windows', launch: (...args) => { launchArguments = args; entered(); return child; } });
  let settled = false; promise.then(() => { settled = true; });
  await launched;
  assert.equal(settled, false);
  assert.equal(launchArguments[0], 'C:\\Windows\\explorer.exe');
  assert.deepEqual(launchArguments[1], ['/select,', '"' + path.join(root, 'docs, sample/规则 & note.md') + '"']);
  assert.equal(launchArguments[2].shell, false);
  assert.equal(launchArguments[2].windowsVerbatimArguments, true);
  assert.equal(launchArguments[2].stdio, 'ignore');
  child.emit('spawn');
  assert.deepEqual(await promise, { requested: true });
  assert.equal(unreferenced, true);
  child.emit('exit', 1);
});

test('missing files, directories, outside targets and replaced external junctions never dispatch', async context => {
  const root = await fixture(context, { 'AGENTS.md': '', 'docs/placeholder': '' });
  const outside = await fixture(context, { 'secret.md': '' });
  let launches = 0;
  const launch = () => { launches += 1; throw new Error('must not launch'); };
  const options = { platform: 'win32', launch };
  await assert.rejects(revealDocument(root, '../outside.md', options), { code: 'outside-project' });
  await assert.rejects(revealDocument(root, 'missing.md', options), { code: 'not-found' });
  await assert.rejects(revealDocument(root, 'docs', options), { code: 'unsafe-path' });
  await symlink(outside, path.join(root, 'linked'), 'junction');
  await assert.rejects(revealDocument(root, 'linked/secret.md', options), { code: 'outside-project' });
  await unlink(path.join(root, 'AGENTS.md'));
  await assert.rejects(revealDocument(root, 'AGENTS.md', options), { code: 'not-found' });
  assert.equal(launches, 0);
});

test('unsupported platforms and spawn failures use sanitized failures without opening a shell', async context => {
  const root = await fixture(context, { 'AGENTS.md': '' });
  await assert.rejects(revealDocument(root, 'AGENTS.md', { platform: 'linux', launch: () => assert.fail('unsupported launch') }), { code: 'unsupported-platform', status: 503 });
  const launch = () => { const child = new EventEmitter(); queueMicrotask(() => child.emit('error', new Error('private launch diagnostics'))); return child; };
  await assert.rejects(revealDocument(root, 'AGENTS.md', { platform: 'win32', launch }), error => error.code === 'reveal-failed' && error.status === 503 && !error.message.includes('private'));
});
