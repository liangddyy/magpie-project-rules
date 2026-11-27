# Development

The repository root is the source and future Git submission entry point. A fresh checkout must have `package.json`, `index.mjs`, `src/` and `page/` directly at its root; no build output is required to import the plugin.

## Prerequisites and checks

- Windows with a local NTFS test directory for write tests.
- Node.js 22.18.0 and npm; browser regressions use installed Google Chrome in a separate headless profile.
- Magpie is not required for the automated fixture suites. Native acceptance is a separate activity.

```powershell
npm ci --ignore-scripts --registry=https://registry.npmjs.org/
npm run check:contract
npm run test:coverage
npm run check:install
npm pack --dry-run
```

The GitHub workflow installs Chrome only on its disposable Windows runner. Do not install/replace a contributor's browser automatically. If Chrome is absent locally, arrange its installation separately before running the browser suites. CI has no npm publication, GitHub release, repository-write or production-deployment step. Check the actual Actions run for the commit being released; local verification is not evidence that a remote run passed.

`check:install` requires Git and Bun on PATH, or `BUN_BIN` pointing to Magpie's managed Bun executable. It copies tracked working-tree files to a temporary Git repository, commits only that disposable fixture, and installs it into a separate temporary consumer with `bun add --ignore-scripts`. Runtime dependencies must be downloaded normally; do not declare `bundledDependencies` without committing actual bundles. The smoke imports the installed plugin and checks bootstrap and both browser ESM modules under Bun. The regular browser suite separately verifies a hoisted installation and sanitized preview. Neither check uses the real Magpie configuration. A tarball extraction alone is not a complete installation; its ordinary dependencies still need installing.

Tests create and clean up exact anonymous fixture paths. Do not use a discovered project or a real Magpie configuration as a write fixture. Never commit `page/runtime-*.js`, `.test-artifacts/`, `release/`, dependencies, environment files or plugin state. Keep a failed/incomplete native check unverified rather than substituting browser evidence.

## Git and local installation

An existing hidden worktree and its ignored `release/project-rules` directory may still back a local Magpie installation. They are intentionally preserved during repository preparation. They are not part of the GitHub repository and should not become a second development source. Continue edits at the repository root. Do not delete the old worktree while Magpie still points to it; switching or uninstalling that local installation is a separate explicit step.

Inspect `git diff --cached` before committing. Keep changes scoped and never rewrite published history or publish npm packages implicitly. The owner-approved publication route is a public GitHub repository with the `magpie-plugin` topic, without a community-registry submission PR. The project uses [MIT](LICENSE); publication details are in [publishing](docs/publishing.md).
