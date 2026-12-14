// Sauvegarde de la base vers la clé USB chiffrée « Kayser-Sauvegarde ».
// - Refuse si la clé n'est pas branchée ou si le volume n'est pas chiffré.
// - Copie cohérente de la base (VACUUM INTO), même si l'app est ouverte.
// - Vérifie la copie (intégrité + empreinte SHA-256) avant de confirmer.
// - Ne supprime jamais d'ancienne sauvegarde.
// Option --avec-cle : ajoute la clé de chiffrement des codes SIM (sinon ils ne
// seraient pas récupérables si le Mac était perdu). Le volume étant chiffré, elle y est protégée.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, cpSync, writeFileSync, readFileSync, statfsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ouvrir, RACINE } from './lib/db.mjs';
import { cle } from './lib/secrets.mjs';

const VOLUME = process.env.KAYSER_OS_SAUVEGARDE ?? '/Volumes/Kayser-Sauvegarde';
const stop = msg => { console.error(`⛔ ${msg}\n   Aucune sauvegarde n'a été faite.`); process.exit(1); };

if (!existsSync(VOLUME)) stop('Clé « Kayser-Sauvegarde » introuvable : branche-la (et déverrouille-la si besoin).');

if (process.platform === 'darwin') {
  const info = execFileSync('diskutil', ['info', '-plist', VOLUME], { encoding: 'utf8' });
  if (!/<key>FileVault<\/key>\s*<true\/>/.test(info)) stop('Le volume n\'est pas chiffré. Chiffre-le d\'abord (Finder → clic droit → Chiffrer).');
}

const libre = (() => { const s = statfsSync(VOLUME); return s.bavail * s.bsize; })();
if (libre < 500e6) stop(`Moins de 500 Mo libres sur la clé (${Math.round(libre / 1e6)} Mo).`);

const horodatage = new Date().toLocaleString('sv-SE').replace(' ', '_').replaceAll(':', '-'); // heure locale
const dest = join(VOLUME, 'Kayser-OS', horodatage);
mkdirSync(dest, { recursive: true });

// 1. Base : copie cohérente
const db = ouvrir();
const fichierDb = join(dest, 'kayser.db');
db.exec(`VACUUM INTO '${fichierDb.replaceAll("'", "''")}'`);
db.close();

// 2. Vérification de la copie
const copie = new DatabaseSync(fichierDb, { readOnly: true });
const integre = copie.prepare('PRAGMA integrity_check').get().integrity_check === 'ok';
const nb = copie.prepare('SELECT count(*) n FROM points_de_vente').get().n;
copie.close();
if (!integre) stop('La copie de la base est corrompue.');

// 3. Fichiers de travail (hors base)
if (existsSync(join(RACINE, 'data', 'import'))) cpSync(join(RACINE, 'data', 'import'), join(dest, 'import'), { recursive: true });

// 4. Clé de chiffrement (option)
const avecCle = process.argv.includes('--avec-cle');
if (avecCle) writeFileSync(join(dest, 'cle-donnees.txt'), cle().toString('base64') + '\n', { mode: 0o600 });

// 5. Manifeste
const sha = createHash('sha256').update(readFileSync(fichierDb)).digest('hex');
writeFileSync(join(dest, 'MANIFESTE.txt'), [
  `Sauvegarde Kayser-OS — ${new Date().toLocaleString('fr-FR')}`,
  `Points de vente : ${nb}`,
  `Intégrité : ok`,
  `SHA-256 kayser.db : ${sha}`,
  `Clé de chiffrement incluse : ${avecCle ? 'oui' : 'non'}`,
  '', 'Restauration : copier kayser.db dans ~/Developer/Kayser-OS/data/ (application fermée).', '',
].join('\n'));

console.log(`✅ Sauvegarde vérifiée : ${dest}`);
console.log(`   ${nb} points de vente · intégrité ok · clé de chiffrement ${avecCle ? 'incluse' : 'non incluse'}`);
console.log(`   Espace libre restant sur la clé : ${(libre / 1e9).toFixed(1)} Go`);
