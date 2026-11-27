import { execFile } from 'node:child_process';
import { Problem } from '../errors.mjs';

function aclCommand(command, source, target, expected = '') {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, RULES_ACL_SOURCE: source, RULES_ACL_TARGET: target, RULES_ACL_EXPECTED: expected };
    for (const key of Object.keys(env)) if (key.toLowerCase() === 'psmodulepath') delete env[key];
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop'; " + command], { windowsHide: true, shell: false, timeout: 10000, maxBuffer: 16384, env }, (error, output) => {
      if (error) reject(new Problem('unsupported', 503, '无法可靠保留 Windows 文件访问权限，未替换原文件。'));
      else resolve(output.trim());
    });
  });
}

export async function preserveAcl(source, temporary) {
  if (process.platform !== 'win32') throw new Problem('unsupported', 503);
  return aclCommand("function Normalize-Descriptor($sddl) { $descriptor = New-Object System.Security.AccessControl.RawSecurityDescriptor($sddl); $descriptor.SetFlags($descriptor.ControlFlags -band (-bnot [System.Security.AccessControl.ControlFlags]::DiscretionaryAclAutoInherited)); $descriptor.GetSddlForm([System.Security.AccessControl.AccessControlSections]::All) }; $acl = Get-Acl -LiteralPath $env:RULES_ACL_SOURCE; Set-Acl -LiteralPath $env:RULES_ACL_TARGET -AclObject $acl; $copy = Get-Acl -LiteralPath $env:RULES_ACL_TARGET; if ((Normalize-Descriptor $copy.Sddl) -ne (Normalize-Descriptor $acl.Sddl) -or $copy.AreAccessRulesProtected -ne $acl.AreAccessRulesProtected) { throw 'ACL verification' }; $acl.Sddl", source, temporary);
}

export async function verifyAcl(source, expected) {
  await aclCommand("$acl = Get-Acl -LiteralPath $env:RULES_ACL_SOURCE; if ($acl.Sddl -ne $env:RULES_ACL_EXPECTED) { throw 'ACL changed' }", source, '', expected);
}
