-- Kayser-OS — schéma v1 (phase 0 + référentiel boutiques)
-- Règles : le Mac est la source de vérité ; tout changement est journalisé ;
-- rien n'est supprimé (on archive) ; le journal est en lecture seule.

PRAGMA foreign_keys = ON;

CREATE TABLE meta (
  cle    TEXT PRIMARY KEY,
  valeur TEXT NOT NULL
);

-- Qui écrit en ce moment (lu par les déclencheurs du journal)
CREATE TABLE contexte (
  id     INTEGER PRIMARY KEY CHECK (id = 1),
  source TEXT NOT NULL DEFAULT 'mac' CHECK (source IN ('mac', 'iphone', 'import', 'systeme'))
);
INSERT INTO contexte (id, source) VALUES (1, 'mac');

-- ---------- Référentiel ----------
CREATE TABLE enseignes (
  id    INTEGER PRIMARY KEY,
  nom   TEXT NOT NULL UNIQUE,
  actif INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0, 1))
);

CREATE TABLE zones (
  id  INTEGER PRIMARY KEY,
  nom TEXT NOT NULL UNIQUE
);

-- Lieu physique : plusieurs points de vente peuvent partager une adresse (ex. Victor Hugo / Victor Hugo Resto)
CREATE TABLE lieux (
  id          INTEGER PRIMARY KEY,
  adresse     TEXT NOT NULL,
  repere      TEXT,
  code_postal TEXT NOT NULL CHECK (code_postal GLOB '[0-9][0-9][0-9][0-9][0-9]'),
  ville       TEXT NOT NULL
);

CREATE TABLE points_de_vente (
  id             INTEGER PRIMARY KEY,
  nom            TEXT NOT NULL,
  enseigne_id    INTEGER NOT NULL REFERENCES enseignes(id),
  zone_id        INTEGER NOT NULL REFERENCES zones(id),
  lieu_id        INTEGER NOT NULL REFERENCES lieux(id),
  telephone      TEXT CHECK (telephone IS NULL OR telephone GLOB '0[1-9] [0-9][0-9] [0-9][0-9] [0-9][0-9] [0-9][0-9]'),
  email          TEXT CHECK (email IS NULL OR email LIKE '%_@_%._%'),
  statut         TEXT NOT NULL DEFAULT 'ouverte' CHECK (statut IN ('ouverte', 'fermee', 'a_venir')),
  date_ouverture TEXT,
  date_fermeture TEXT,
  notes          TEXT,
  UNIQUE (enseigne_id, nom)
);

CREATE TABLE personnes (
  id        INTEGER PRIMARY KEY,
  nom       TEXT NOT NULL,
  email     TEXT CHECK (email IS NULL OR email LIKE '%_@_%._%'),
  telephone TEXT,
  notes     TEXT
);

CREATE TABLE affectations (
  id                INTEGER PRIMARY KEY,
  personne_id       INTEGER NOT NULL REFERENCES personnes(id),
  point_de_vente_id INTEGER NOT NULL REFERENCES points_de_vente(id),
  role              TEXT NOT NULL CHECK (role IN ('chef_secteur', 'responsable')),
  UNIQUE (personne_id, point_de_vente_id, role)
);

CREATE TABLE plateformes (
  id  INTEGER PRIMARY KEY,
  nom TEXT NOT NULL UNIQUE
);
INSERT INTO plateformes (nom) VALUES ('Deliveroo'), ('Uber Eats');

CREATE TABLE comptes_plateforme (
  id                INTEGER PRIMARY KEY,
  point_de_vente_id INTEGER NOT NULL REFERENCES points_de_vente(id),
  plateforme_id     INTEGER NOT NULL REFERENCES plateformes(id),
  identifiant       INTEGER NOT NULL,
  auto_accept       INTEGER CHECK (auto_accept IN (0, 1)),
  tablette          INTEGER CHECK (tablette IN (0, 1)),
  secrets_chiffres  TEXT,   -- SIM / PIN / PUK, chiffrés AES-256-GCM ; jamais envoyés à l'iPhone
  UNIQUE (plateforme_id, identifiant),
  UNIQUE (point_de_vente_id, plateforme_id)
);

-- ---------- Traçabilité ----------
CREATE TABLE journal (
  id                INTEGER PRIMARY KEY,
  horodatage        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  source            TEXT NOT NULL,
  table_nom         TEXT NOT NULL,
  enregistrement_id INTEGER NOT NULL,
  action            TEXT NOT NULL CHECK (action IN ('creation', 'modification', 'suppression')),
  champ             TEXT,
  ancienne_valeur   TEXT,
  nouvelle_valeur   TEXT
);
CREATE INDEX journal_cible ON journal (table_nom, enregistrement_id);

-- Modifications proposées depuis l'iPhone, en attente de validation sur le Mac
CREATE TABLE propositions (
  id                INTEGER PRIMARY KEY,
  cree_le           TEXT NOT NULL,   -- sur l'iPhone
  recu_le           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  table_nom         TEXT NOT NULL,
  enregistrement_id INTEGER NOT NULL,
  champ             TEXT NOT NULL,
  valeur_vue        TEXT,            -- valeur affichée sur l'iPhone au moment de la saisie
  nouvelle_valeur   TEXT,
  statut            TEXT NOT NULL DEFAULT 'en_attente'
                    CHECK (statut IN ('en_attente', 'validee', 'refusee', 'conflit')),
  traite_le         TEXT
);

-- ---------- Garde-fous ----------
CREATE TRIGGER journal_lecture_seule_maj BEFORE UPDATE ON journal
BEGIN SELECT RAISE(ABORT, 'Le journal est en lecture seule'); END;
CREATE TRIGGER journal_lecture_seule_suppr BEFORE DELETE ON journal
BEGIN SELECT RAISE(ABORT, 'Le journal est en lecture seule'); END;

CREATE TRIGGER pdv_suppression_interdite BEFORE DELETE ON points_de_vente
BEGIN SELECT RAISE(ABORT, 'Suppression interdite : passer le statut à « fermee »'); END;

CREATE TRIGGER compte_identifiant_mac_seulement BEFORE UPDATE OF identifiant ON comptes_plateforme
WHEN (SELECT source FROM contexte WHERE id = 1) = 'iphone'
BEGIN SELECT RAISE(ABORT, 'Un identifiant plateforme ne se modifie que sur le Mac'); END;

CREATE TRIGGER compte_secrets_mac_seulement BEFORE UPDATE OF secrets_chiffres ON comptes_plateforme
WHEN (SELECT source FROM contexte WHERE id = 1) = 'iphone'
BEGIN SELECT RAISE(ABORT, 'Les codes SIM ne se modifient que sur le Mac'); END;

-- Les déclencheurs de journal et d'identifiant immuable sont générés par scripts/init-db.mjs
