#!/usr/bin/env node
/**
 * Déploie l'API PNIGVS sur Cloudflare Workers (Neon PostgreSQL).
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const node22Bin = path.join(process.env.HOME ?? '', '.nvm/versions/node/v22.22.3/bin');
if (existsSync(node22Bin)) {
  process.env.PATH = `${node22Bin}${path.delimiter}${process.env.PATH ?? ''}`;
}

const wranglerConfig = path.join(root, 'deploy/wrangler.api.toml');

const WORKER_SECRETS = [
  'DATABASE_URL',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET_NAME',
  'R2_PUBLIC_BASE_URL',
];

function run(command, args, cwd = root, input) {
  const result = spawnSync(command, args, {
    cwd,
    env: process.env,
    stdio: input ? ['pipe', 'inherit', 'inherit'] : 'inherit',
    input,
    shell: false,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function readEnvValue(name) {
  if (process.env[name]?.trim()) {
    return process.env[name].trim().replace(/^['"]|['"]$/g, '');
  }
  const envPath = path.join(root, '.env');
  if (!existsSync(envPath)) return '';
  const match = readFileSync(envPath, 'utf8').match(new RegExp(`^${name}=(.+)$`, 'm'));
  return match?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? '';
}

const databaseUrl = readEnvValue('DATABASE_URL');
if (!databaseUrl) {
  console.error('DATABASE_URL manquant (.env ou variable d’environnement).');
  process.exit(1);
}

for (const secretName of WORKER_SECRETS) {
  const value = readEnvValue(secretName);
  if (!value) {
    if (secretName === 'DATABASE_URL') {
      console.error('DATABASE_URL manquant.');
      process.exit(1);
    }
    if (secretName.startsWith('R2_')) {
      continue;
    }
    continue;
  }
  console.log(`\n→ Secret ${secretName} (Worker pnigvs-api)\n`);
  run(
    'pnpm',
    ['exec', 'wrangler', 'secret', 'put', secretName, `--config=${wranglerConfig}`],
    root,
    value,
  );
}

const r2Ready =
  readEnvValue('R2_ACCOUNT_ID') &&
  readEnvValue('R2_ACCESS_KEY_ID') &&
  readEnvValue('R2_SECRET_ACCESS_KEY') &&
  readEnvValue('R2_BUCKET_NAME');

if (!r2Ready) {
  console.warn(
    '\n⚠ R2 incomplet dans .env — les téléchargements médias/documents échoueront tant que R2 n’est pas configuré (Render + Worker).\n',
  );
}

console.log('\n→ Déploiement Worker pnigvs-api\n');
run('pnpm', ['exec', 'wrangler', 'deploy', `--config=${wranglerConfig}`]);

console.log('\n✓ API Worker déployée.\n');
