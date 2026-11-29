import { execFile } from 'node:child_process';
import path from 'node:path';
import { existsSync } from 'node:fs';
import os from 'node:os';

export function magpieExecutable(configured = '', { platform = process.platform, env = process.env, home = os.homedir(), exists = existsSync } = {}) {
  if (configured) return configured;
  const candidates = platform === 'darwin' ? [
    '/Applications/Magpie.app/Contents/MacOS/magpie',
    path.posix.join(home, 'Applications/Magpie.app/Contents/MacOS/magpie'),
  ] : platform === 'win32' && env.LOCALAPPDATA ? [path.win32.join(env.LOCALAPPDATA, 'Programs', 'magpie', 'magpie.com')] : [];
  return candidates.find(candidate => exists(candidate)) || 'magpie';
}

export function createExecutor(executable = magpieExecutable(), launch = execFile) {
  return args => new Promise((resolve, reject) => {
    launch(executable, args, { timeout: 20000, maxBuffer: 4 * 1024 * 1024, windowsHide: true, shell: false }, (error, stdout, stderr = '') => {
      if (error) return reject(new Error('Magpie 来源不可用。'));
      if (stderr.includes("reads no agent's session history until you allow it")) return reject(new Error('Magpie 会话历史未授权。'));
      try { resolve(JSON.parse(stdout)); } catch { reject(new Error('Magpie 返回格式不受支持。')); }
    });
  });
}
