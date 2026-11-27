import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fixture } from '../helpers.mjs';
import { atomicWrite } from '../../src/files/atomic-write.mjs';

const execute = promisify(execFile);
const describeAcl = "$acl = Get-Acl -LiteralPath $env:RULES_ACL_SOURCE; [pscustomobject]@{ Owner = $acl.GetOwner([System.Security.Principal.SecurityIdentifier]).Value; Group = $acl.GetGroup([System.Security.Principal.SecurityIdentifier]).Value; Protected = $acl.AreAccessRulesProtected; Rules = @($acl.GetAccessRules($true, $true, [System.Security.Principal.SecurityIdentifier]) | ForEach-Object { [pscustomobject]@{ Identity = $_.IdentityReference.Value; Rights = [int]$_.FileSystemRights; Type = [int]$_.AccessControlType; Inherited = $_.IsInherited; Inheritance = [int]$_.InheritanceFlags; Propagation = [int]$_.PropagationFlags } }) } | ConvertTo-Json -Depth 4 -Compress";

async function aclSnapshot(source, protect = false) {
  const env = { ...process.env, RULES_ACL_SOURCE: source };
  for (const key of Object.keys(env)) if (key.toLowerCase() === 'psmodulepath') delete env[key];
  const setup = protect ? "$acl = Get-Acl -LiteralPath $env:RULES_ACL_SOURCE; $acl.SetAccessRuleProtection($true, $false); $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().User; $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($identity, 'FullControl', 'Allow'); $acl.SetAccessRule($rule); Set-Acl -LiteralPath $env:RULES_ACL_SOURCE -AclObject $acl; " : '';
  const { stdout } = await execute('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; " + setup + describeAcl], { env, shell: false, windowsHide: true, timeout: 10000, maxBuffer: 16384 });
  return JSON.parse(stdout.trim());
}

test('Windows replacement retains the protected original owner, group and access rules', { skip: process.platform !== 'win32' }, async context => {
  const root = await fixture(context, { 'AGENTS.md': 'protected-original' });
  const target = path.join(root, 'AGENTS.md');
  const before = await aclSnapshot(target, true);
  assert.equal(before.Protected, true);
  assert.equal(before.Rules.length, 1);
  assert.equal(before.Rules[0].Inherited, false);
  await atomicWrite(target, Buffer.from('protected-saved'));
  const after = await aclSnapshot(target);
  assert.deepEqual(after, before);
  assert.equal(await readFile(target, 'utf8'), 'protected-saved');
  assert.deepEqual(await readdir(root), ['AGENTS.md']);
});
