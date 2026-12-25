#!/usr/bin/env node
/**
 * Build + déploiement Cloudflare Pages — application métier (dashboard.*).
 */
import { copyFileSync, cpSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const node22Bin = path.join(process.env.HOME ?? '', '.nvm/versions/node/v22.22.3/bin');
if (existsSync(node22Bin)) {
  process.env.PATH = `${node22Bin}${path.delimiter}${process.env.PATH ?? ''}`;
}

const portalDir = path.join(root, 'artifacts/education-portal');
const distDir = path.join(portalDir, 'dist/public');
const wranglerConfig = path.join(root, 'deploy/wrangler.dashboard.toml');
const portalWrangler = path.join(portalDir, 'wrangler.toml');

const env = {
  ...process.env,
  NODE_ENV: 'production',
  BASE_PATH: '/',
  PORT: '4173',
  VITE_PORTAL_SURFACE: 'dashboard',
  VITE_LOGIN_PORTAL_URL:
    process.env.VITE_LOGIN_PORTAL_URL ?? 'https://login-agent.voyagesdecouvertes-menaet.ci',
};

function run(command, args, cwd = root) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    stdio: 'inherit',
    shell: false,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log('\n→ Build tableau de bord (dashboard.*)\n');
run('pnpm', ['--filter', '@workspace/education-portal', 'run', 'build']);

cpSync(path.join(root, 'deploy/redirects/agents/_redirects'), path.join(distDir, '_redirects'));

copyFileSync(wranglerConfig, portalWrangler);

console.log('\n→ Déploiement Cloudflare Pages (pnigvs-dashboard)\n');
const deployArgs = [
  'pages',
  'deploy',
  distDir,
  '--project-name=pnigvs-dashboard',
  '--commit-dirty=true',
];

if (process.env.CF_PAGES_BRANCH) {
  deployArgs.push(`--branch=${process.env.CF_PAGES_BRANCH}`);
}

run('pnpm', ['exec', 'wrangler', ...deployArgs], portalDir);

const ensureDomain = path.join(root, 'scripts/ensure-pages-custom-domain.mjs');
if (existsSync(ensureDomain)) {
  console.log('\n→ Domaine personnalisé Pages (dashboard.*)\n');
  run('node', [ensureDomain, 'pnigvs-dashboard', 'dashboard.voyagesdecouvertes-menaet.ci']);
}

console.log('\n✓ Dashboard déployé → dashboard.voyagesdecouvertes-menaet.ci\n');
