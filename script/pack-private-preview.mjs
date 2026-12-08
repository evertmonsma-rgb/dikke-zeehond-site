// Run manually after editing .private-preview/, then commit the encrypted bundle.
// access.json is local-only; keep its password private.
import { createCipheriv, createHash, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const source = path.resolve('.private-preview');
const { password } = JSON.parse(readFileSync(path.join(source, 'access.json'), 'utf8'));
if (typeof password !== 'string' || !password.length || (password.length < 20 && !process.argv.includes('--allow-short-passphrase'))) throw new Error('Use a unique access code or multi-word passphrase of at least 20 characters.');
const salt = randomBytes(16), iv = randomBytes(12);
const files = {};
const names = ['trouwen-feesten.html', 'groepen.html',
  ...['trouwen-assets', 'groepen-assets'].flatMap(dir => readdirSync(path.join(source, dir)).map(n => dir + '/' + n))];
for (const name of names) {
  const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.webp': 'image/webp' }[path.extname(name)];
  if (!type) throw new Error('Unexpected file type: ' + name);
  files['/' + name] = { type, data: readFileSync(path.join(source, name)).toString('base64') };
}
const cipher = createCipheriv('aes-256-gcm', scryptSync(password, salt, 32), iv);
const encrypted = Buffer.concat([cipher.update(JSON.stringify(files)), cipher.final()]);
writeFileSync('server/private/trouwen.enc.json', JSON.stringify({
  salt: salt.toString('hex'), iv: iv.toString('hex'), tag: cipher.getAuthTag().toString('hex'),
  verifier: createHash('sha256').update(salt.toString('hex') + ':' + password).digest('hex'),
  data: encrypted.toString('base64'),
}));
console.log('Encrypted preview updated. No access details printed.');
