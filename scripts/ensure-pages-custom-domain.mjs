#!/usr/bin/env node
/**
 * Attache un domaine personnalisé à un projet Cloudflare Pages (OAuth wrangler).
 * Usage: node scripts/ensure-pages-custom-domain.mjs <project> <hostname>
 */
import { readFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const accountId = process.env.CF_ACCOUNT_ID ?? '482f6d7406a79ec809079a667674fbdc';

function wranglerOAuthToken() {
  const configPath = path.join(os.homedir(), 'Library/Preferences/.wrangler/config/default.toml');
  if (!existsSync(configPath)) {
    throw new Error('Wrangler non connecté — exécutez `pnpm exec wrangler login`.');
  }
  const raw = readFileSync(configPath, 'utf8');
  const match = raw.match(/^oauth_token\s*=\s*"([^"]+)"/m);
  if (!match) throw new Error('Token OAuth wrangler introuvable.');
  return match[1];
}

async function cfFetch(token, url, init) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const body = await res.json();
  if (!body.success) {
    const msg = body.errors?.map((e) => e.message).join('; ') || res.statusText;
    throw new Error(msg);
  }
  return body;
}

const project = process.argv[2];
const hostname = process.argv[3];

if (!project || !hostname) {
  console.error('Usage: node scripts/ensure-pages-custom-domain.mjs <project> <hostname>');
  process.exit(1);
}

const token = wranglerOAuthToken();
const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${project}/domains`;

const list = await cfFetch(token, base);
const existing = list.result?.find((d) => d.name === hostname);

if (existing) {
  console.log(`✓ ${hostname} déjà sur ${project} (statut: ${existing.status})`);
  if (existing.verification_data?.error_message) {
    console.log(`  → ${existing.verification_data.error_message}`);
  }
} else {
  const created = await cfFetch(token, base, {
    method: 'POST',
    body: JSON.stringify({ name: hostname }),
  });
  console.log(`✓ Domaine ajouté sur ${project} (statut: ${created.result.status})`);
}

console.log(`
DNS (zone voyagesdecouvertes-menaet.ci) :
  • Supprimez l’ancien enregistrement « dashboard » qui pointe vers l’hébergement cPanel.
  • Créez un CNAME : dashboard → ${project}.pages.dev (proxy orange activé).

Ou : Cloudflare → Workers & Pages → ${project} → Custom domains → activer ${hostname}.
`);
