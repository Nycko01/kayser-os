// Crée la base : schéma + déclencheurs de journal + identifiants immuables.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ouvrir, CHEMIN_DB, RACINE } from './lib/db.mjs';

const TABLES_JOURNALISEES = ['enseignes', 'zones', 'lieux', 'points_de_vente', 'personnes',
  'affectations', 'plateformes', 'comptes_plateforme'];
const CHAMPS_MASQUES = { comptes_plateforme: ['secrets_chiffres'] };

if (existsSync(CHEMIN_DB)) {
  console.error(`⛔ La base existe déjà : ${CHEMIN_DB}\n   Rien n'a été modifié.`);
  process.exit(1);
}

const db = ouvrir();
db.exec('BEGIN');
db.exec(readFileSync(join(RACINE, 'db', 'schema.sql'), 'utf8'));

const src = `(SELECT source FROM contexte WHERE id = 1)`;
for (const t of TABLES_JOURNALISEES) {
  const cols = db.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name);
  const masques = CHAMPS_MASQUES[t] ?? [];
  const val = (pfx, c) => masques.includes(c)
    ? `CASE WHEN ${pfx}.${c} IS NULL THEN NULL ELSE '[chiffré]' END` : `${pfx}.${c}`;
  const json = pfx => `json_object(${cols.map(c => `'${c}', ${val(pfx, c)}`).join(', ')})`;

  db.exec(`CREATE TRIGGER ${t}_id_immuable BEFORE UPDATE OF id ON ${t}
    BEGIN SELECT RAISE(ABORT, 'Identifiant interne immuable'); END;`);
  db.exec(`CREATE TRIGGER ${t}_j_creation AFTER INSERT ON ${t} BEGIN
    INSERT INTO journal (source, table_nom, enregistrement_id, action, nouvelle_valeur)
    VALUES (${src}, '${t}', NEW.id, 'creation', ${json('NEW')}); END;`);
  db.exec(`CREATE TRIGGER ${t}_j_suppression AFTER DELETE ON ${t} BEGIN
    INSERT INTO journal (source, table_nom, enregistrement_id, action, ancienne_valeur)
    VALUES (${src}, '${t}', OLD.id, 'suppression', ${json('OLD')}); END;`);
  for (const c of cols.filter(c => c !== 'id')) {
    db.exec(`CREATE TRIGGER ${t}_j_${c} AFTER UPDATE OF ${c} ON ${t}
      WHEN OLD.${c} IS NOT NEW.${c} BEGIN
      INSERT INTO journal (source, table_nom, enregistrement_id, action, champ, ancienne_valeur, nouvelle_valeur)
      VALUES (${src}, '${t}', NEW.id, 'modification', '${c}', ${val('OLD', c)}, ${val('NEW', c)}); END;`);
  }
}
db.prepare("INSERT INTO meta VALUES ('version_schema', '1'), ('cree_le', ?)").run(new Date().toISOString());
db.exec('COMMIT');
db.close();
console.log(`✅ Base créée : ${CHEMIN_DB}`);
