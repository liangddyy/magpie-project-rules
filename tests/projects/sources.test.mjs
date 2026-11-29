import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSources } from '../../src/projects/sources.mjs';
import { createExecutor, magpieExecutable } from '../../src/projects/magpie-cli.mjs';

test('CLI discovery supports macOS application bundles, explicit paths and Windows without relying on the current host', () => {
  const system = '/Applications/Magpie.app/Contents/MacOS/magpie';
  const user = '/Users/test user/Applications/Magpie.app/Contents/MacOS/magpie';
  const options = { platform: 'darwin', home: '/Users/test user', exists: candidate => candidate === system || candidate === user };
  assert.equal(magpieExecutable('', options), system);
  assert.equal(magpieExecutable('', { ...options, exists: candidate => candidate === user }), user);
  assert.equal(magpieExecutable('', { ...options, exists: () => false }), 'magpie');
  assert.equal(magpieExecutable('/custom app/magpie', { ...options, exists: () => assert.fail('explicit path must win') }), '/custom app/magpie');
  const windows = 'C:\\Users\\test\\AppData\\Local\\Programs\\magpie\\magpie.com';
  assert.equal(magpieExecutable('', { platform: 'win32', env: { LOCALAPPDATA: 'C:\\Users\\test\\AppData\\Local' }, exists: candidate => candidate === windows }), windows);
  assert.equal(magpieExecutable('', { platform: 'win32', env: {}, exists: () => assert.fail('no relative install path') }), 'magpie');
  assert.equal(magpieExecutable('', { platform: 'linux' }), 'magpie');
});

test('sources whitelist metadata, isolate failure and report truncation', async () => {
  const execute = async args => {
    if (args[0] === 'library') throw new Error('unavailable');
    return [{ cwd: 'F:/example', agent: 'codex', last: '2026-11-26T01:00:00Z', transcript: 'private', title: 'private' }];
  };
  const result = await loadSources(execute, 1);
  assert.deepEqual(result.records, [{ path: 'F:/example', source: 'sessions', last: '2026-11-26T01:00:00.000Z' }]);
  assert.equal(result.sources[0].status, 'limited');
  assert.equal(result.sources[1].status, 'unavailable');
  assert.ok(!JSON.stringify(result).includes('private'));
});

test('invalid source structure is unavailable, not a successful empty result', async () => {
  const result = await loadSources(async () => ({ unexpected: true }));
  assert.equal(result.records.length, 0);
  assert.ok(result.sources.every(source => source.status === 'unavailable'));
});

test('malformed rows never masquerade as a successful empty source', async () => {
  const result = await loadSources(async () => [null, { unexpected: true }]);
  assert.equal(result.records.length, 0);
  assert.ok(result.sources.every(source => source.status === 'unavailable'));
});

test('rows without a usable directory do not discard valid projects from the same source', async () => {
  const result = await loadSources(async args => args[0] === 'sessions' ? [
    { cwd: 'F:/first', last: '2026-11-26T01:00:00Z', transcript: 'private' },
    { cwd: '' }, null, { unexpected: true }, { cwd: '  ' },
    { cwd: 'F:/second', last: 'invalid' },
  ] : [{ dir: '' }, { dir: 'F:/library', title: 'private' }]);
  assert.deepEqual(result.records, [
    { path: 'F:/first', source: 'sessions', last: '2026-11-26T01:00:00.000Z' },
    { path: 'F:/second', source: 'sessions', last: '' },
    { path: 'F:/library', source: 'library', last: '' },
  ]);
  assert.deepEqual(result.sources, [{ name: 'sessions', status: 'limited' }, { name: 'library', status: 'limited' }]);
  assert.ok(!JSON.stringify(result).includes('private'));
});

test('CLI bounds child execution and treats zero-exit denied session history as unavailable', async () => {
  let called = false;
  const execute = createExecutor('magpie', (executable, args, options, callback) => {
    called = true;
    assert.equal(executable, 'magpie');
    assert.equal(options.shell, false);
    assert.equal(options.windowsHide, true);
    assert.equal(options.timeout, 20000);
    assert.equal(options.maxBuffer, 4194304);
    callback(null, '[]', "magpie reads no agent's session history until you allow it: magpie sessions read on all (or on <agent>…), or the Sessions page\n");
  });
  const result = await loadSources(execute);
  assert.equal(called, true);
  assert.equal(result.sources[0].status, 'unavailable');
});
