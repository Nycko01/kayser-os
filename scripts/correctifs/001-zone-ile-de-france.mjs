// Correctif 001 — 14/12/2026 : la zone « Paris » devient « Île-de-France »
// (elle couvre aussi Issy, Neuilly, Puteaux, Clichy, Levallois, Bailly-Romainvilliers).
// Rejouable sans risque : ne fait rien si c'est déjà appliqué. Modification journalisée.
import { ouvrir, avecSource } from '../lib/db.mjs';

const db = ouvrir();
const z = db.prepare("SELECT id FROM zones WHERE nom = 'Paris'").get();
if (!z) {
  console.log('ℹ️  Déjà appliqué : aucune zone « Paris » à renommer.');
} else {
  avecSource(db, 'mac', () => db.prepare("UPDATE zones SET nom = 'Île-de-France' WHERE id = ?").run(z.id));
  const n = db.prepare('SELECT count(*) n FROM points_de_vente WHERE zone_id = ?').get(z.id).n;
  console.log(`✅ Zone renommée en « Île-de-France » (${n} points de vente concernés). Modification inscrite au journal.`);
}
db.close();
