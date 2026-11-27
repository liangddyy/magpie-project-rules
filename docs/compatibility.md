# Compatibility

## Supported validation baseline

- Windows amd64 with Magpie 0.1.4572, managed Bun 1.4.5 and WebView2 158.0.4370.33.
- Automated fixtures use Node.js 22.18.0 and separate headless Google Chrome profiles.
- File writes are allowed only on Windows fixed local NTFS drives after capability/ACL checks. Network/UNC/WSL and unverified environments stay read-only or are rejected.
- No macOS, Linux or remote-deployment support is claimed.

Local-directory installation and the plugin-managed loopback service were verified in an isolated Magpie application-data configuration. The host starts/stops the service; a separately operated daemon is not required. A clean GitHub installation still needs checking after the actual public repository is created.

## Observed behavior and limits

Native checks observed theme inheritance and light appearance, three-column layout, maximize/restore, fixture discovery, safe save, missing-reference creation, new root-entry creation, dirty navigation cancellation and tray reopen. Port readiness stops navigation to an unconfirmed service. The WebView2 profile did not fully follow the application-data isolation; see [acceptance](acceptance.md).

Native Console/CSP capture remains unverified. Explorer dispatch is covered by injected-process and browser tests, not an actual visible Explorer acceptance session. Automated tests do not replace either outstanding native check.

Root entry discovery checks only AGENTS.md, CLAUDE.md and GEMINI.md; explicit references still expand within the project. A directory that has only unreferenced nested entries is intentionally reported as having no root rules.

Magpie may cache the iframe across sidebar navigation or tray hiding. After installing this update, retain editing contents before deliberately reloading/reopening the page. Version0.1.4 detects subsequent session changes and offers explicit in-page reconnect. Dirty contents require copying or explicit discard; pending/unknown writes prohibit reload and are never retried automatically. This is not persistent draft recovery or cross-restart write reconciliation.
