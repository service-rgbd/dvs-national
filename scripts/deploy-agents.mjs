#!/usr/bin/env node
/**
 * Déploie login.* puis dashboard.* (remplace l’ancien bundle pnigvs-agents).
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function run(script) {
  const result = spawnSync('node', [path.join(root, 'scripts', script)], {
    cwd: root,
    env: process.env,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

run('deploy-login.mjs');
run('deploy-dashboard.mjs');
