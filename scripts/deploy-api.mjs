// Deploy the new alcode-store-api Worker only. Requires CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.
// Does not touch any other Worker, database, zone, or DNS record.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const account = process.env.CLOUDFLARE_ACCOUNT_ID || 'b0d3e78379d9c80af110bd0624d51458';
if (!process.env.CLOUDFLARE_API_TOKEN) {
  console.error('Set CLOUDFLARE_API_TOKEN before deploying alcode-store-api.');
  process.exit(1);
}
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: root, env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: account }, ...opts });
  if (r.status) process.exit(r.status);
};
run('node', ['scripts/content.mjs']);
run('node', ['scripts/build-api-catalog.mjs']);
run('npx', ['--yes', 'esbuild', 'worker/src/index.js', '--bundle', '--format=esm', '--outfile=worker/dist/index.js', '--platform=neutral']);
const toml = fs.readFileSync(path.join(root, 'worker/wrangler.toml'), 'utf8');
if (toml.includes('REPLACE_AFTER_CREATE')) {
  console.error('Put the alcode-store D1 database id in worker/wrangler.toml before deploying.');
  process.exit(1);
}
run('npx', ['--yes', 'wrangler', 'deploy', '--config', 'worker/wrangler.toml']);
console.log('Deployed alcode-store-api only.');
