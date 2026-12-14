// Accès à la base SQLite locale (module natif node:sqlite — aucune dépendance externe).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CHEMIN_DB = process.env.KAYSER_OS_DB ?? join(RACINE, 'data', 'kayser.db');

export function ouvrir() {
  mkdirSync(dirname(CHEMIN_DB), { recursive: true });
  const db = new DatabaseSync(CHEMIN_DB);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  return db;
}

// Toute écriture passe par ici : la source est inscrite au journal.
export function avecSource(db, source, fn) {
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE contexte SET source = ? WHERE id = 1').run(source);
    const r = fn();
    db.prepare("UPDATE contexte SET source = 'mac' WHERE id = 1").run();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
