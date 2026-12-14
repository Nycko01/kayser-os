// Contrôle de santé : intégrité, comptages, garde-fous (testés puis annulés).
import { ouvrir } from './lib/db.mjs';
import { cle, dechiffrer } from './lib/secrets.mjs';

const db = ouvrir();
let ok = true;
const test = (libelle, cond) => { console.log(`${cond ? '✅' : '❌'} ${libelle}`); ok &&= cond; };
const echoue = sql => { db.exec('SAVEPOINT t'); try { db.exec(sql); return false; } catch { return true; } finally { db.exec('ROLLBACK TO t; RELEASE t'); } };

test('Intégrité du fichier', db.prepare('PRAGMA integrity_check').get().integrity_check === 'ok');
test('Liens entre tables', db.prepare('PRAGMA foreign_key_check').all().length === 0);

const n = t => db.prepare(`SELECT count(*) n FROM ${t}`).get().n;
console.log(`   ${n('points_de_vente')} points de vente · ${n('comptes_plateforme')} comptes · ${n('journal')} lignes de journal`);

test('Suppression d\'un point de vente bloquée', echoue('DELETE FROM points_de_vente WHERE id = (SELECT min(id) FROM points_de_vente)'));
test('Journal non modifiable', echoue("UPDATE journal SET source = 'x'"));
test('Journal non effaçable', echoue('DELETE FROM journal'));
test('Identifiant interne immuable', echoue('UPDATE points_de_vente SET id = id + 100000 WHERE id = (SELECT min(id) FROM points_de_vente)'));
test('ID Deliveroo non modifiable depuis l\'iPhone', echoue(
  "UPDATE contexte SET source = 'iphone'; UPDATE comptes_plateforme SET identifiant = identifiant + 1"));
test('Code postal à 5 chiffres exigé', echoue("UPDATE lieux SET code_postal = '6600'"));
test('Secrets absents du journal', db.prepare(
  "SELECT count(*) n FROM journal WHERE nouvelle_valeur LIKE '%v1:%' OR ancienne_valeur LIKE '%v1:%'").get().n === 0);

const s = db.prepare('SELECT secrets_chiffres FROM comptes_plateforme WHERE secrets_chiffres IS NOT NULL LIMIT 1').get();
if (s) {
  try { dechiffrer(s.secrets_chiffres, cle()); test('Codes SIM déchiffrables avec la clé du Trousseau', true); }
  catch { test('Codes SIM déchiffrables avec la clé du Trousseau', false); }
}
db.close();
console.log(ok ? '\nTout est conforme.' : '\n⚠️  Au moins un contrôle a échoué.');
process.exit(ok ? 0 : 1);
