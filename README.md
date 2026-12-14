# Kayser-OS

Logiciel personnel, hébergé uniquement sur le Mac, pour l'ensemble du travail Groupe Kayser.

## Principes
- **Le Mac est la source de vérité.** L'iPhone consulte une copie et *propose* des modifications.
- **Chaque proposition iPhone est validée donnée par donnée** sur le Mac. Un conflit est signalé, jamais écrasé.
- **Tout est journalisé** (qui, quand, avant, après). Le journal ne se modifie pas.
- **On ne supprime pas, on archive.**
- **Les données ne quittent pas le Mac** : `data/` est exclu de git et rangé hors iCloud.
- **Aucune dépendance externe** tant que ce n'est pas nécessaire (base : module natif `node:sqlite`).

## Prérequis
Node.js ≥ 26 · Python ≥ 3.14 (exports) · macOS avec FileVault activé.

## Commandes
| Commande | Effet |
|---|---|
| `npm run db:init` | Crée la base `data/kayser.db` (refuse si elle existe déjà) |
| `npm run db:import:boutiques` | Importe le référentiel boutiques (une seule fois) |
| `npm run db:check` | Vérifie l'intégrité et tous les garde-fous |
| `npm run sauvegarde` | Sauvegarde vérifiée sur la clé chiffrée |

## Arborescence
```
db/          schéma SQL
scripts/     création, import, contrôles
docs/        décisions d'architecture
data/        base et fichiers de travail — JAMAIS dans git
```

## Sauvegarde
Brancher la clé (volume chiffré `Kayser-Sauvegarde`), puis `npm run sauvegarde`.
Chaque sauvegarde est un dossier daté sur la clé ; aucune n'est jamais supprimée automatiquement.
Restauration : application fermée, copier `kayser.db` de la sauvegarde vers `data/`.
