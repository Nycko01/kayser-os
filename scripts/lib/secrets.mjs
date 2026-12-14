// Chiffrement des données sensibles (codes SIM / PIN / PUK).
// Clé AES-256 stockée dans le Trousseau macOS, jamais dans un fichier du projet.
import { execFileSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const SERVICE = 'kayser-os';
const COMPTE = 'cle-donnees';

function lireTrousseau() {
  try {
    return execFileSync('security', ['find-generic-password', '-s', SERVICE, '-a', COMPTE, '-w'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return null; }
}

export function cle({ creerSiAbsente = false } = {}) {
  let b64;
  if (process.platform === 'darwin') {
    b64 = lireTrousseau();
    if (!b64 && creerSiAbsente) {
      b64 = randomBytes(32).toString('base64');
      execFileSync('security', ['add-generic-password', '-s', SERVICE, '-a', COMPTE, '-w', b64,
        '-l', 'Kayser-OS — clé de chiffrement des données']);
      console.log('🔑 Clé de chiffrement créée dans le Trousseau (« Kayser-OS — clé de chiffrement des données »).');
    }
  } else {
    b64 = process.env.KAYSER_OS_CLE; // hors macOS : tests uniquement
  }
  if (!b64) throw new Error('Clé de chiffrement introuvable dans le Trousseau.');
  const k = Buffer.from(b64, 'base64');
  if (k.length !== 32) throw new Error('Clé de chiffrement invalide.');
  return k;
}

export function chiffrer(objet, k) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', k, iv);
  const corps = Buffer.concat([c.update(JSON.stringify(objet), 'utf8'), c.final()]);
  return 'v1:' + Buffer.concat([iv, c.getAuthTag(), corps]).toString('base64');
}

export function dechiffrer(texte, k) {
  if (!texte?.startsWith('v1:')) throw new Error('Format chiffré inconnu.');
  const b = Buffer.from(texte.slice(3), 'base64');
  const d = createDecipheriv('aes-256-gcm', k, b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
}
