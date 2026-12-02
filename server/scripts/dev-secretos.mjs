// Carga los secretos de "pedidos de desarrollo por WhatsApp" en todos los repos.
// Lo corre Joaquín en SU terminal (los tokens no pasan por Claude):
//   cd BOT-TECHDI/server ; node scripts/dev-secretos.mjs
// Pide: el token de GitHub (GITHUB_DEV_TOKEN) y el de Claude (`claude setup-token`).
// Genera DEV_WEBHOOK_SECRET y lo imprime para pegarlo en Railway.
import crypto from 'crypto';
import readline from 'readline';
import sodium from 'libsodium-wrappers';
import { REPOS } from '../src/services/devRequests.logic.js';

function preguntarOculto(texto) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(texto)) rl.output.write(texto); };
    rl.question(texto, (v) => { rl.close(); process.stdout.write('\n'); resolve(v.trim()); });
  });
}

const ghToken = await preguntarOculto('Token de GitHub (GITHUB_DEV_TOKEN): ');
const claudeToken = await preguntarOculto('Token de Claude (salida de `claude setup-token`): ');
if (!ghToken || !claudeToken) { console.error('Faltan tokens.'); process.exit(1); }
const webhookSecret = crypto.randomBytes(32).toString('hex');

await sodium.ready;
const api = async (path, opts = {}) => {
  const res = await fetch(`https://api.github.com${path}`, {
    ...opts,
    headers: { Authorization: `Bearer ${ghToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  return res.status === 204 || res.status === 201 ? null : res.json();
};

async function setSecret(repo, name, value) {
  const { key, key_id } = await api(`/repos/${repo}/actions/secrets/public-key`);
  const enc = sodium.crypto_box_seal(sodium.from_string(value), sodium.from_base64(key, sodium.base64_variants.ORIGINAL));
  await api(`/repos/${repo}/actions/secrets/${name}`, {
    method: 'PUT',
    body: JSON.stringify({ encrypted_value: sodium.to_base64(enc, sodium.base64_variants.ORIGINAL), key_id }),
  });
}

let ok = 0;
for (const r of REPOS) {
  try {
    await setSecret(r.repo, 'CLAUDE_CODE_OAUTH_TOKEN', claudeToken);
    await setSecret(r.repo, 'DEV_WEBHOOK_SECRET', webhookSecret);
    console.log(`✔ ${r.repo}`);
    ok++;
  } catch (err) {
    console.log(`✘ ${r.repo}: ${err.message.slice(0, 160)}`);
  }
}
console.log(`\n${ok}/${REPOS.length} repos listos.`);
console.log('\nAhora en Railway (servicio bot-techdi → Variables) cargá:');
console.log('  GITHUB_DEV_TOKEN    = el mismo token de GitHub que pegaste recién');
console.log(`  DEV_WEBHOOK_SECRET  = ${webhookSecret}`);
