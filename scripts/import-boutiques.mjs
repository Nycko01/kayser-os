// Import initial du référentiel boutiques depuis data/import/boutiques.json (fichier nettoyé et validé).
// Les codes SIM/PIN/PUK sont chiffrés, puis retirés du fichier source.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ouvrir, avecSource, RACINE } from './lib/db.mjs';
import { cle, chiffrer } from './lib/secrets.mjs';

const FICHIER = join(RACINE, 'data', 'import', 'boutiques.json');
const d = JSON.parse(readFileSync(FICHIER, 'utf8'));
const db = ouvrir();

if (db.prepare('SELECT count(*) n FROM points_de_vente').get().n > 0) {
  console.error('⛔ Des points de vente existent déjà. Import annulé, rien n\'a été modifié.');
  process.exit(1);
}

const avecSecrets = d.points_de_vente.some(p => p.comptes.some(c => c.secrets));
const k = avecSecrets ? cle({ creerSiAbsente: true }) : null;
const b = v => (v === null || v === undefined ? null : v ? 1 : 0);

avecSource(db, 'import', () => {
  const ids = { enseigne: {}, zone: {}, lieu: {}, personne: {}, plateforme: {} };
  for (const n of d.enseignes) ids.enseigne[n] = db.prepare('INSERT INTO enseignes (nom) VALUES (?)').run(n).lastInsertRowid;
  for (const n of d.zones) ids.zone[n] = db.prepare('INSERT INTO zones (nom) VALUES (?)').run(n).lastInsertRowid;
  for (const l of d.lieux) ids.lieu[l.cle] = db.prepare(
    'INSERT INTO lieux (adresse, repere, code_postal, ville) VALUES (?, ?, ?, ?)')
    .run(l.adresse, l.repere, l.code_postal, l.ville).lastInsertRowid;
  for (const p of d.personnes) ids.personne[p.cle] = db.prepare('INSERT INTO personnes (nom) VALUES (?)').run(p.nom).lastInsertRowid;
  for (const r of db.prepare('SELECT id, nom FROM plateformes').all()) ids.plateforme[r.nom] = r.id;

  for (const p of d.points_de_vente) {
    const id = db.prepare(`INSERT INTO points_de_vente
      (nom, enseigne_id, zone_id, lieu_id, telephone, email, statut) VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(p.nom, ids.enseigne[p.enseigne], ids.zone[p.zone], ids.lieu[p.lieu], p.telephone, p.email, p.statut)
      .lastInsertRowid;
    for (const a of p.affectations) db.prepare(
      'INSERT OR IGNORE INTO affectations (personne_id, point_de_vente_id, role) VALUES (?, ?, ?)')
      .run(ids.personne[a.personne], id, a.role);
    for (const c of p.comptes) db.prepare(`INSERT INTO comptes_plateforme
      (point_de_vente_id, plateforme_id, identifiant, auto_accept, tablette, secrets_chiffres) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(id, ids.plateforme[c.plateforme], c.identifiant, b(c.auto_accept), b(c.tablette),
        c.secrets ? chiffrer(c.secrets, k) : null);
  }
});

// Les codes en clair ne restent pas sur le disque.
for (const p of d.points_de_vente) for (const c of p.comptes) delete c.secrets;
writeFileSync(FICHIER, JSON.stringify(d, null, 1));

const n = t => db.prepare(`SELECT count(*) n FROM ${t}`).get().n;
console.log(`✅ Import terminé : ${n('points_de_vente')} points de vente, ${n('lieux')} lieux, ` +
  `${n('personnes')} personnes, ${n('comptes_plateforme')} comptes plateforme, ${n('journal')} lignes de journal.`);
console.log('🔒 Codes SIM chiffrés et retirés de boutiques.json.');
db.close();
